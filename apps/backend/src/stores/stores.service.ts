import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ItemsRepository,
  ShoppingListEntriesRepository,
  ShoppingListsRepository,
  StoreAccountsRepository,
  StoreOrdersRepository,
  StoreProductLinksRepository,
  Transactional,
  type ShoppingListRow,
  type StoreAccountRow,
  type StoreOrderLineRecord,
} from '@pantry-pal/db';
import {
  MAX_STORE_SEARCH_RESULTS,
  STORE_ACCOUNT_ERROR,
  STORE_ALTERNATIVES,
  STORE_MATCH,
  STORE_ORDER_ERROR,
  STORE_ORDER_HISTORY,
  STORE_ORDER_STATUS,
  STORE_SIGN_IN_MINUTES,
  type ShoppingListStore,
  type StoreAccount,
  type StoreAccountErrorCode,
  type StoreMinimumOrder,
  type StoreOrder,
  type StoreOrderDraft,
  type StoreOrderDraftLine,
  type StoreOrderErrorCode,
  type StoreOverview,
  type StoreProduct,
} from '@pantry-pal/shared';
import type {
  ConfirmStoreSignInDto,
  PlaceStoreOrderDto,
  SetShoppingListStoreDto,
  StartStoreSignInDto,
} from '@pantry-pal/shared/dto';

import type { AuthenticatedUser, Membership } from '../common/request-context';
import { ChangeFeed } from '../realtime/change-feed';
import { ShoppingListsService } from '../shopping-lists/shopping-lists.service';
import { rankHits } from './product-search';
import { SecretBox } from './secret-box';
import {
  StoreAccountRequiredError,
  StoreRejectedError,
  StoreUnreachableError,
  StoreWrongCodeError,
  type ProviderOrderReceipt,
  type StoreAccountSession,
  type StoreProvider,
  type StoreRequestContext,
  type StoreSignIn,
} from './store-provider';
import { StoreProviders } from './store-providers';
import { toStoreOrder } from './store.mapper';

/** How long a search or a price check may take before the store counts as unreachable. */
const LOOKUP_TIMEOUT_MS = 15_000;
/**
 * How long the order form may take: a search per entry, and a store read
 * through its pages (ATB) takes a second or two for each.
 */
const DRAFT_TIMEOUT_MS = 45_000;
/** How long a store may take to take an order, or to sign in. */
const ORDER_TIMEOUT_MS = 30_000;
/** How many of a store's searches an order form runs at once: one per entry, so a few at a time. */
const DRAFT_SEARCH_CONCURRENCY = 4;

/** A refusal whose `code` the client words itself; the message is for everyone else. */
function refusal(
  status: HttpStatus,
  code: StoreOrderErrorCode | StoreAccountErrorCode,
  message: string,
  extra: Record<string, unknown> = {},
): { statusCode: HttpStatus; message: string; code: string } {
  return { statusCode: status, message, code, ...extra };
}

/** `+380671234567` as an account's label: enough for its owner to know it, `+380 •• ••• 45 67`. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `+${digits.slice(0, 3)} •• ••• ${digits.slice(-4, -2)} ${digits.slice(-2)}`;
}

function toStoreAccount(row: StoreAccountRow): StoreAccount {
  return {
    provider: row.provider,
    label: row.label,
    linkedAt: (row.linkedAt ?? row.updatedAt).toISOString(),
  };
}

/** Whether an answer says the store needs the user to sign in to their account there again. */
function needsAccount(error: unknown): boolean {
  if (!(error instanceof HttpException)) return false;
  const response = error.getResponse();
  return (
    typeof response === 'object' &&
    (response as { code?: unknown }).code === STORE_ORDER_ERROR.AccountRequired
  );
}

/** `fn` over every value, at most `limit` at a time, keeping their order. */
async function mapConcurrently<T, R>(
  values: readonly T[],
  limit: number,
  fn: (value: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = Array.from({ length: values.length });
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < values.length) {
      const index = next;
      next += 1;
      // Each worker takes the next value once its own is done: that is the point.
      // oxlint-disable-next-line no-await-in-loop
      results[index] = await fn(values[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return results;
}

/**
 * Ordering shopping lists from online stores, the same for every store: which
 * store a list is bound to, the order form's suggestions, and sending an
 * order. Each store's own way of searching and taking orders is its provider's
 * (`StoreProvider`); nothing here knows a store's API.
 *
 * Any member may bind a list and order from it. Ordering needs the server, so
 * none of this goes through the offline mirror: the binding is served over
 * REST and announced by its own socket event, and an order ticks off what it
 * ordered through `ShoppingListsService`, which the mirror then pulls.
 *
 * **Accounts at stores.** A store that orders into the user's own account
 * (`StoreProvider.signIn`, ATB) is linked per user, by signing in there through
 * the server: the store texts a code, the user types it in. What the sign-in
 * holds meanwhile, and the session after, are sealed by `SecretBox` into
 * `store_accounts`. Every call to such a store carries the caller's session,
 * and cookies the store renews are sealed and saved again after it. Ordering
 * needs one (409 `account-required`), and a store that has signed it out
 * forgets it, so the user signs in again.
 */
@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);

  constructor(
    private readonly providers: StoreProviders,
    private readonly lists: ShoppingListsRepository,
    private readonly entries: ShoppingListEntriesRepository,
    private readonly items: ItemsRepository,
    private readonly links: StoreProductLinksRepository,
    private readonly orders: StoreOrdersRepository,
    private readonly accounts: StoreAccountsRepository,
    private readonly box: SecretBox,
    private readonly shopping: ShoppingListsService,
    private readonly changes: ChangeFeed,
  ) {}

  /**
   * What this server orders from, which of the household's lists have a store,
   * and the caller's own accounts at the stores that need one.
   */
  async overview(membership: Membership): Promise<StoreOverview> {
    const bound = await this.lists.withStores(membership.householdId);
    return {
      providers: this.providers.list().map((provider) => provider.info),
      lists: bound.map((row) => ({ listId: row.id, provider: row.storeProvider })),
      accounts: await this.accountsOf(membership.userId),
    };
  }

  /** The user's linked accounts, at the stores this server still offers. */
  async accountsOf(userId: string): Promise<StoreAccount[]> {
    const rows = await this.accounts.listLinked(userId);
    return rows
      .filter((row) => this.providers.get(row.provider)?.signIn !== undefined)
      .map(toStoreAccount);
  }

  /**
   * Starts linking the user's account at a store: the store texts a code to
   * the phone. What the store's sign-in holds until the code comes is kept,
   * sealed, for `STORE_SIGN_IN_MINUTES`; starting again replaces it.
   */
  async startSignIn(
    user: AuthenticatedUser,
    providerCode: string,
    dto: StartStoreSignInDto,
  ): Promise<void> {
    const { provider, signIn } = this.signInProvider(providerCode);
    const { pending } = await this.call(ORDER_TIMEOUT_MS, user, null, (context) =>
      signIn.start(dto.phone, context),
    );
    await this.accounts.savePending(user.id, provider.code, {
      label: maskPhone(dto.phone),
      secret: this.box.seal(pending),
      expiresAt: new Date(Date.now() + STORE_SIGN_IN_MINUTES * 60_000),
    });
  }

  /**
   * Finishes linking with the code from the store's SMS: the session the store
   * answers with replaces whatever the user had there. A wrong code is a 400
   * `wrong-code`, and the sign-in still waits; none waiting is a 409
   * `sign-in-expired`.
   */
  async confirmSignIn(
    user: AuthenticatedUser,
    providerCode: string,
    dto: ConfirmStoreSignInDto,
  ): Promise<StoreAccount> {
    const { provider, signIn } = this.signInProvider(providerCode);
    const row = await this.accounts.find(user.id, provider.code);
    const waiting =
      row !== undefined &&
      row.status === 'pending' &&
      row.expiresAt !== null &&
      row.expiresAt.getTime() > Date.now();
    const pending = waiting ? this.box.open(row.secret) : undefined;
    if (row === undefined || pending === undefined) {
      throw new ConflictException(
        refusal(
          HttpStatus.CONFLICT,
          STORE_ACCOUNT_ERROR.SignInExpired,
          'No sign-in is waiting for a code. Start it again.',
        ),
      );
    }

    const { session } = await this.call(ORDER_TIMEOUT_MS, user, null, (context) =>
      signIn.confirm(pending, dto.code, context),
    );
    const saved = await this.accounts.saveLinked(user.id, provider.code, {
      label: row.label,
      secret: this.box.seal(session),
    });
    return toStoreAccount(saved);
  }

  /** Forgets the user's account at a store, and any sign-in in progress there. */
  async unlink(user: AuthenticatedUser, providerCode: string): Promise<void> {
    await this.accounts.delete(user.id, providerCode);
  }

  /** Binds a list to a store this server offers, or unbinds it. Archived lists too: it is a setting. */
  async setListStore(
    membership: Membership,
    listId: string,
    dto: SetShoppingListStoreDto,
  ): Promise<ShoppingListStore> {
    const { householdId } = membership;
    if (dto.provider !== null && this.providers.get(dto.provider) === undefined) {
      throw new BadRequestException(`This server does not order from "${dto.provider}"`);
    }

    const current = await this.lists.findById(householdId, listId);
    if (current === undefined) throw new NotFoundException('Shopping list not found');
    if (current.storeProvider === dto.provider) return { listId, provider: dto.provider };

    const row = await this.lists.setStore(householdId, listId, dto.provider);
    if (row === undefined) throw new NotFoundException('Shopping list not found');

    this.changes.publish({
      type: 'shopping-list.store-changed',
      householdId,
      listId,
      provider: row.storeProvider,
    });
    return { listId, provider: row.storeProvider };
  }

  /** A store's catalog, searched: for picking a product other than the one suggested. */
  async search(
    user: AuthenticatedUser,
    providerCode: string,
    query: string,
  ): Promise<StoreProduct[]> {
    const provider = this.providers.get(providerCode);
    if (provider === undefined) throw new NotFoundException('This server does not order there');

    return this.withSession(user, provider, (account) =>
      this.call(LOOKUP_TIMEOUT_MS, user, account, (context) =>
        provider.search(query, MAX_STORE_SEARCH_RESULTS, context),
      ),
    );
  }

  /**
   * The order form: each entry still to buy, in the order it was added, with a
   * product to suggest — what the item was ordered as last time at this store
   * if it is still sold, else the store's best hit for the item's name that
   * shares a word with it — and a few other hits. An entry the store has
   * nothing alike for comes without a product, for the user to pick or search.
   */
  async draft(
    membership: Membership,
    user: AuthenticatedUser,
    listId: string,
  ): Promise<StoreOrderDraft> {
    const { householdId } = membership;
    const { provider } = this.orderableList(await this.findList(householdId, listId));

    const entries = await this.entries.stillToBuy(householdId, listId);
    const itemIds = [...new Set(entries.map((entry) => entry.itemId))];
    const items = new Map(
      (await this.items.findByIds(householdId, itemIds)).map((item) => [item.id, item]),
    );
    const links = new Map(
      (await this.links.forItems(householdId, provider.code, itemIds)).map((link) => [
        link.itemId,
        link.productId,
      ]),
    );

    return this.withSession(user, provider, (account) =>
      this.draftLines(user, provider, account, entries, items, links),
    );
  }

  private draftLines(
    user: AuthenticatedUser,
    provider: StoreProvider,
    account: StoreAccountSession | null,
    entries: readonly { id: string; itemId: string; quantity: number }[],
    items: ReadonlyMap<string, { id: string; name: string }>,
    links: ReadonlyMap<string, string>,
  ): Promise<StoreOrderDraft> {
    return this.call(DRAFT_TIMEOUT_MS, user, account, async (context) => {
      const remembered = new Map(
        (await provider.products([...new Set(links.values())], context)).map((product) => [
          product.id,
          product,
        ]),
      );

      const minimumOrder = this.minimumOrder(provider, context);
      const lines = await mapConcurrently(
        // An entry whose item is gone (deleted a moment ago) has nothing to order.
        entries.flatMap((entry) => {
          const item = items.get(entry.itemId);
          return item === undefined ? [] : [{ entry, item }];
        }),
        DRAFT_SEARCH_CONCURRENCY,
        async ({ entry, item }): Promise<StoreOrderDraftLine> => {
          const linked = remembered.get(links.get(item.id) ?? '');
          // A whole page of hits, ranked here: a store's own search may answer with
          // anything rather than nothing (ATB found a mirror for "Rice") and rank
          // condensed milk above milk, so only a hit sharing a word with the item's
          // name is suggested on its own, the plainest first.
          const ranked = rankHits(
            item.name,
            (await provider.search(item.name, MAX_STORE_SEARCH_RESULTS, context)).filter(
              (hit) => hit.id !== linked?.id,
            ),
          );
          const product =
            (linked?.available === true ? linked : undefined) ??
            ranked.find(({ hit, likeness }) => hit.available && likeness > 0)?.hit ??
            null;
          const candidates = [
            ...(linked === undefined ? [] : [linked]),
            ...ranked.map(({ hit }) => hit),
          ];
          return {
            entryId: entry.id,
            itemId: item.id,
            itemName: item.name,
            quantity: entry.quantity,
            product,
            matchedBy:
              product === null
                ? null
                : product === linked
                  ? STORE_MATCH.Remembered
                  : STORE_MATCH.Search,
            alternatives: candidates
              .filter((candidate) => candidate !== product)
              .slice(0, STORE_ALTERNATIVES),
          };
        },
      );

      return { provider: provider.info, lines, minimumOrder: await minimumOrder };
    });
  }

  /**
   * The store's minimum order, for the form to warn about. Only a warning, so a
   * store that does not answer leaves it out rather than failing the form.
   */
  private async minimumOrder(
    provider: StoreProvider,
    context: StoreRequestContext,
  ): Promise<StoreMinimumOrder | null> {
    if (provider.orderMinimum === undefined) return null;
    try {
      return await provider.orderMinimum(context);
    } catch (error) {
      this.logger.warn(
        `${provider.code} did not say its minimum order: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /** A list's orders, newest first. */
  async ordersFor(membership: Membership, listId: string): Promise<StoreOrder[]> {
    const { householdId } = membership;
    await this.findList(householdId, listId);
    return (await this.orders.forList(householdId, listId, STORE_ORDER_HISTORY)).map(toStoreOrder);
  }

  /**
   * Sends an order to the list's store, and ticks off what it ordered.
   *
   * 1. A replay — an order with this id exists — answers with it as it stands.
   * 2. The list must still be bound to the store the form was filled for, and
   *    every entry still on it; the store prices the products itself, now,
   *    and each must be sold and in stock. Nothing has been sent yet when any
   *    of that fails (409, with a `code`).
   * 3. The order is recorded as `sending` and committed before the store is
   *    called, outside any transaction, so an order the store may have taken
   *    is never lost — and no row stays locked while a store answers.
   * 4. Taken: the order becomes `placed`; each item remembers its product, for
   *    the next order; its entries are ticked off, into the cart, so the list
   *    shows what is still to buy elsewhere. Refused or unreachable: `failed`,
   *    with the reason, and a 502 or 503 whose `code` says which.
   */
  async place(
    membership: Membership,
    user: AuthenticatedUser,
    listId: string,
    dto: PlaceStoreOrderDto,
  ): Promise<StoreOrder> {
    const { householdId, userId } = membership;

    const existing = await this.orders.findById(householdId, dto.id);
    if (existing !== undefined) return this.replay(existing.listId, listId, toStoreOrder(existing));

    const list = await this.findList(householdId, listId);
    if (list.archivedAt !== null) {
      throw new ConflictException(`"${list.name}" is archived: restore it before ordering from it`);
    }
    if (list.storeProvider !== dto.provider) {
      throw new ConflictException(
        refusal(
          HttpStatus.CONFLICT,
          STORE_ORDER_ERROR.StoreChanged,
          'The list is ordered from another store now. Open the order form again.',
        ),
      );
    }
    const { provider } = this.orderableList(list);

    // A store that orders into the user's own account needs it linked: say so before anything is sent.
    const account = provider.signIn === undefined ? null : await this.session(userId, provider);
    if (provider.signIn !== undefined && account === null) {
      throw new ConflictException(
        refusal(
          HttpStatus.CONFLICT,
          STORE_ORDER_ERROR.AccountRequired,
          `Sign in to your account at ${provider.info.name} first.`,
        ),
      );
    }

    const found = new Map(
      (
        await this.entries.findMany(
          householdId,
          listId,
          dto.lines.map((line) => line.entryId),
        )
      ).map((entry) => [entry.id, entry]),
    );
    const ordered = dto.lines.flatMap((line) => {
      const entry = found.get(line.entryId);
      return entry === undefined ? [] : [{ line, entry }];
    });
    if (ordered.length !== dto.lines.length) {
      throw new ConflictException(
        refusal(
          HttpStatus.CONFLICT,
          STORE_ORDER_ERROR.ListChanged,
          'Something ordered is no longer on the list. Open the order form again.',
        ),
      );
    }

    const lines = await this.call(LOOKUP_TIMEOUT_MS, user, account, async (context) => {
      const products = new Map(
        (
          await provider.products([...new Set(dto.lines.map((line) => line.productId))], context)
        ).map((product) => [product.id, product]),
      );
      const priced = ordered.flatMap(({ line, entry }) => {
        const product = products.get(line.productId);
        return product?.available === true ? [{ product, quantity: line.quantity, entry }] : [];
      });
      if (priced.length !== ordered.length) {
        const unavailable = dto.lines
          .filter((line) => products.get(line.productId)?.available !== true)
          .map((line) => line.productId);
        throw new ConflictException(
          refusal(
            HttpStatus.CONFLICT,
            STORE_ORDER_ERROR.ProductUnavailable,
            `Not sold or out of stock: ${unavailable.join(', ')}`,
            { productIds: unavailable },
          ),
        );
      }
      return priced;
    });

    const records: StoreOrderLineRecord[] = lines.map(({ product, quantity, entry }) => ({
      entryId: entry.id,
      itemId: entry.itemId,
      productId: product.id,
      name: product.name,
      packageSize: product.packageSize,
      quantity,
      price: product.price,
    }));
    const total = records.reduce((sum, line) => sum + line.price * line.quantity, 0);

    const created = await this.orders.create({
      id: dto.id,
      householdId,
      listId,
      provider: provider.code,
      status: STORE_ORDER_STATUS.Sending,
      lines: records,
      total,
      currency: provider.info.currency,
      createdBy: userId,
    });
    if (created === undefined) {
      // The same order, sent twice at once: the other request is sending it.
      const twin = await this.orders.findById(householdId, dto.id);
      if (twin === undefined) {
        throw new ConflictException('This order id is taken. Make a new one and send it again.');
      }
      return this.replay(twin.listId, listId, toStoreOrder(twin));
    }

    let receipt: ProviderOrderReceipt;
    try {
      receipt = await this.call(ORDER_TIMEOUT_MS, user, account, (context) =>
        provider.placeOrder(
          {
            id: dto.id,
            lines: lines.map(({ product, quantity }) => ({ product, quantity })),
            total,
            comment: dto.comment === undefined || dto.comment === '' ? null : dto.comment,
            customerName: user.displayName,
          },
          context,
        ),
      );
    } catch (error) {
      await this.orders.settle(householdId, dto.id, {
        status: STORE_ORDER_STATUS.Failed,
        externalId: null,
        externalUrl: null,
        // A store's own words, or none: an internal error's message is not for members to read.
        failure: error instanceof HttpException ? error.message : 'The order could not be sent',
      });
      // Signed out at the store: forget the session, so the user is asked to sign in again.
      if (needsAccount(error)) await this.accounts.delete(userId, provider.code);
      throw error;
    } finally {
      await this.saveSession(userId, provider, account);
    }

    try {
      return await this.recordPlaced(membership, listId, provider, dto.id, receipt, records);
    } catch (error) {
      // The store has the order; only our record of it failed. It stays `sending`.
      this.logger.error(
        `Order ${dto.id} was taken by ${provider.code} as ${receipt.externalId}, but recording it failed`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  /** The order taken: settled, its products remembered, its entries ticked off. One transaction. */
  @Transactional()
  private async recordPlaced(
    membership: Membership,
    listId: string,
    provider: StoreProvider,
    id: string,
    receipt: ProviderOrderReceipt,
    lines: readonly StoreOrderLineRecord[],
  ): Promise<StoreOrder> {
    const { householdId } = membership;

    const row = await this.orders.settle(householdId, id, {
      status: receipt.status,
      externalId: receipt.externalId,
      externalUrl: receipt.externalUrl,
      failure: null,
    });
    if (row === undefined) throw new NotFoundException('Order not found');

    await this.links.save(
      householdId,
      provider.code,
      lines.map(({ itemId, productId }) => ({ itemId, productId })),
    );
    await this.shopping.checkEntries(
      membership,
      listId,
      lines.map((line) => line.entryId),
    );
    return toStoreOrder(row);
  }

  /** An order sent again answers as it stands, but only on the list it was made for. */
  private replay(orderListId: string, listId: string, order: StoreOrder): StoreOrder {
    if (orderListId !== listId) {
      throw new ConflictException('This order id is taken. Make a new one and send it again.');
    }
    return order;
  }

  /** The list's store, while this server offers it; 409 when it has none, or one no longer offered. */
  private orderableList(list: ShoppingListRow): { provider: StoreProvider } {
    const provider =
      list.storeProvider === null ? undefined : this.providers.get(list.storeProvider);
    if (provider === undefined) {
      throw new ConflictException(
        refusal(
          HttpStatus.CONFLICT,
          STORE_ORDER_ERROR.StoreChanged,
          list.storeProvider === null
            ? 'The list has no store to order from'
            : `This server no longer orders from "${list.storeProvider}"`,
        ),
      );
    }
    return { provider };
  }

  /** A store this server offers that signs in; 404 for any other. */
  private signInProvider(code: string): { provider: StoreProvider; signIn: StoreSignIn } {
    const provider = this.providers.get(code);
    if (provider?.signIn === undefined) {
      throw new NotFoundException('This server does not sign in to that store');
    }
    return { provider, signIn: provider.signIn };
  }

  /**
   * The user's session at a store that orders into their account, for the
   * length of `run`, saved again if the store renewed it. Other stores get none.
   */
  private async withSession<T>(
    user: AuthenticatedUser,
    provider: StoreProvider,
    run: (account: StoreAccountSession | null) => Promise<T>,
  ): Promise<T> {
    const account = provider.signIn === undefined ? null : await this.session(user.id, provider);
    try {
      return await run(account);
    } finally {
      await this.saveSession(user.id, provider, account);
    }
  }

  /** The user's linked session at the store, or `null`: none, pending, or sealed under another key. */
  private async session(
    userId: string,
    provider: StoreProvider,
  ): Promise<StoreAccountSession | null> {
    const row = await this.accounts.find(userId, provider.code);
    if (row?.status !== 'linked') return null;
    const data = this.box.open(row.secret);
    return data === undefined ? null : { data, changed: false };
  }

  private async saveSession(
    userId: string,
    provider: StoreProvider,
    account: StoreAccountSession | null,
  ): Promise<void> {
    if (account?.changed !== true) return;
    await this.accounts.updateSecret(userId, provider.code, this.box.seal(account.data));
    account.changed = false;
  }

  private async findList(householdId: string, listId: string): Promise<ShoppingListRow> {
    const list = await this.lists.findById(householdId, listId);
    if (list === undefined) throw new NotFoundException('Shopping list not found');
    return list;
  }

  /**
   * Runs provider calls with a deadline, in the user's language and with their
   * session at the store, and turns a store's failures into answers: a refusal
   * is a 502 (`store-rejected`), a store out of reach or too slow a 503
   * (`store-unreachable`), a session it signed out a 409 (`account-required`)
   * and a wrong code a 400 (`wrong-code`). The deadline holds even for a
   * provider that ignores the signal.
   */
  private async call<T>(
    timeoutMs: number,
    user: AuthenticatedUser,
    account: StoreAccountSession | null,
    run: (context: StoreRequestContext) => Promise<T>,
  ): Promise<T> {
    const signal = AbortSignal.timeout(timeoutMs);
    const deadline = new Promise<never>((_resolve, reject) => {
      signal.addEventListener(
        'abort',
        () => reject(new StoreUnreachableError('The store did not answer in time')),
        { once: true },
      );
    });

    try {
      return await Promise.race([run({ locale: user.locale, signal, account }), deadline]);
    } catch (error) {
      if (error instanceof StoreAccountRequiredError) {
        throw new ConflictException(
          refusal(HttpStatus.CONFLICT, STORE_ORDER_ERROR.AccountRequired, error.message),
          { cause: error },
        );
      }
      if (error instanceof StoreWrongCodeError) {
        throw new BadRequestException(
          refusal(HttpStatus.BAD_REQUEST, STORE_ACCOUNT_ERROR.WrongCode, error.message),
          { cause: error },
        );
      }
      if (error instanceof StoreRejectedError) {
        throw new BadGatewayException(
          refusal(HttpStatus.BAD_GATEWAY, STORE_ORDER_ERROR.StoreRejected, error.message),
          { cause: error },
        );
      }
      if (error instanceof StoreUnreachableError) {
        throw new ServiceUnavailableException(
          refusal(
            HttpStatus.SERVICE_UNAVAILABLE,
            STORE_ORDER_ERROR.StoreUnreachable,
            error.message,
          ),
          { cause: error },
        );
      }
      throw error;
    }
  }
}
