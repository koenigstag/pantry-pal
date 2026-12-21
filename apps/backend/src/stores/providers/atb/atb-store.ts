import { Logger } from '@nestjs/common';
import {
  localeLookupOrder,
  STORE_ORDER_STATUS,
  STORE_PROVIDER,
  type StoreMinimumOrder,
  type StoreProduct,
  type StoreProviderInfo,
} from '@pantry-pal/shared';

import {
  StoreAccountRequiredError,
  StoreRejectedError,
  StoreUnreachableError,
  StoreWrongCodeError,
  type ProviderOrder,
  type ProviderOrderReceipt,
  type StoreProvider,
  type StoreRequestContext,
  type StoreSignIn,
} from '../../store-provider';
import { ATB_ORIGIN, AtbHttp, type AtbResponse, type Fetch } from './atb-http';
import {
  isSignedIn,
  packageSizeOf,
  parseCartTotals,
  parseCsrfToken,
  parseForms,
  parseProductPage,
  parseSearchResults,
  signInMessage,
  type AtbListing,
  type AtbProductPage,
  type PageForm,
} from './atb-pages';
import { CookieJar, type StoredCookie } from './cookie-jar';

/** Product pages fetched at once, to price an order form's suggestions or an order. */
const PAGE_CONCURRENCY = 3;

/** Where ATB ID's sign-in starts: the site's own link, which redirects to ATB ID's phone form. */
const SIGN_IN_PATH = '/oidcauth?authclient=oidc';

/** A sign-in waiting for its code: the session so far, and the form that takes the code. */
interface AtbPending {
  cookies: StoredCookie[];
  action: string;
  fields: Record<string, string>;
  /** The field the code goes in, or one per digit where the form splits it. */
  codeFields: string[];
}

/** A signed-in session: ATB's cookies. */
interface AtbSession {
  cookies: StoredCookie[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function asPending(value: unknown): AtbPending {
  if (
    !isRecord(value) ||
    !Array.isArray(value.cookies) ||
    typeof value.action !== 'string' ||
    !isRecord(value.fields) ||
    !Array.isArray(value.codeFields)
  ) {
    throw new StoreRejectedError('The sign-in to ATB was lost: start it again');
  }
  return value as unknown as AtbPending;
}

/** `+380671234567` as ATB ID's phone field formats it as it is typed: `(067) 123 4567`. */
export function rawPhoneOf(phone: string): string {
  const local = phone.replace(/^\+38/, '');
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)} ${local.slice(6)}`;
}

/**
 * The form that takes the SMS code: a field named for a code, or a row of
 * one-character fields. The phone form has a disabled `code` field (`+38`),
 * which is not it.
 */
export function findCodeForm(html: string): { form: PageForm; codeFields: string[] } | null {
  for (const form of parseForms(html)) {
    const open = form.fields.filter((field) => !field.disabled && field.type !== 'hidden');
    const digits = open.filter((field) => field.maxLength === 1);
    if (digits.length >= 4) return { form, codeFields: digits.map((field) => field.name) };

    const field = open.find(
      (candidate) => /otp|code|sms|pin/i.test(candidate.name) && !/phone/i.test(candidate.name),
    );
    if (field !== undefined) return { form, codeFields: [field.name] };
  }
  return null;
}

/** A form's fields as the browser would send them: every one not disabled, as filled. */
function valuesOf(form: PageForm, leaveOut: readonly string[] = []): Record<string, string> {
  return Object.fromEntries(
    form.fields
      .filter((field) => !field.disabled && !leaveOut.includes(field.name))
      .map((field) => [field.name, field.value]),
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
      // Each worker takes the next value once its own is done.
      // oxlint-disable-next-line no-await-in-loop
      results[index] = await fn(values[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return results;
}

/**
 * ATB (atbmarket.com), through its own website, since it offers no API.
 *
 * - **The catalog** is its search page (`/sch?query=`) and its product pages,
 *   read as a signed-in visitor where the user linked their account, so the
 *   prices are their branch's; else as a guest, whose branch is ATB's default.
 *   A product's id is its page's slug.
 * - **Signing in** is ATB ID's own: the site's sign-in link, a phone form at
 *   `mobapp.atbmarket.com`, the SMS code (posted to `…/login`, in `otp`, beside
 *   hidden fields the page fills), and back to the site with its session, which
 *   is all the session is — cookies. Tried on a real account on 2026-12-21.
 * - **An order** goes into the user's own ATB cart: each product's page gives
 *   the cart's ids and a CSRF token, and the cart's endpoint
 *   (`/shop/cart/wquantity`, as the site's scripts call it) takes the quantity,
 *   added to what the cart holds of it already. The user finishes the order on
 *   ATB's site — delivery, and payment on receipt — so the order is `in-cart`.
 *
 * Every page that does not read as expected is logged by its path and status,
 * never its query, cookies, the phone or the code.
 */
export class AtbStoreProvider implements StoreProvider {
  readonly code = STORE_PROVIDER.Atb;
  readonly info: StoreProviderInfo = {
    code: STORE_PROVIDER.Atb,
    name: 'АТБ',
    currency: 'UAH',
    homepage: ATB_ORIGIN,
    requiresAccount: true,
  };
  readonly signIn: StoreSignIn = {
    start: (phone, context) => this.startSignIn(phone, context),
    confirm: (pending, code, context) => this.confirmSignIn(pending, code, context),
  };

  private readonly logger = new Logger(AtbStoreProvider.name);

  constructor(private readonly fetcher: Fetch = fetch) {}

  async search(
    query: string,
    limit: number,
    context: StoreRequestContext,
  ): Promise<StoreProduct[]> {
    const http = this.session(context);
    const page = await http.get(`${this.base(context)}/sch?${new URLSearchParams({ query })}`);
    this.expectPage(page, 'search');
    this.keep(context, http);
    return parseSearchResults(page.text)
      .slice(0, limit)
      .map((listing) => this.fromListing(listing));
  }

  async products(ids: readonly string[], context: StoreRequestContext): Promise<StoreProduct[]> {
    const http = this.session(context);
    const pages = await mapConcurrently(ids, PAGE_CONCURRENCY, async (slug) => {
      const page = await http.get(this.productUrl(slug, context));
      if (page.status === 404) return null;
      this.expectPage(page, 'product');
      const product = parseProductPage(page.text);
      if (product === null) this.unexpected('a product page without a product', page);
      return product === null ? null : this.fromPage(slug, product);
    });
    this.keep(context, http);
    return pages.filter((product): product is StoreProduct => product !== null);
  }

  /**
   * ATB's minimum order, as its cart page states it, and what the cart holds:
   * the user's own cart where they linked their account, a guest's empty one
   * otherwise. The whole cart must reach the minimum before ATB lets the order
   * be finished.
   */
  async orderMinimum(context: StoreRequestContext): Promise<StoreMinimumOrder> {
    const http = this.session(context);
    const page = await http.get('/shop/cart/index');
    this.expectPage(page, 'cart');
    this.keep(context, http);
    const { minimum, inCart } = parseCartTotals(page.text);
    return { amount: minimum, inStoreCart: inCart };
  }

  async placeOrder(
    order: ProviderOrder,
    context: StoreRequestContext,
  ): Promise<ProviderOrderReceipt> {
    if (context.account === null) throw new StoreAccountRequiredError('Sign in to ATB first');
    const http = this.session(context);

    const held = await this.cartQuantities(http);
    // One product at a time, as a person adds them: each needs its page's ids and token.
    for (const line of order.lines) {
      // oxlint-disable-next-line no-await-in-loop
      const page = await http.get(this.productUrl(line.product.id, context));
      this.expectPage(page, 'product');
      if (!isSignedIn(page.text)) {
        this.keep(context, http);
        throw new StoreAccountRequiredError('ATB signed this account out');
      }
      const product = parseProductPage(page.text);
      const token = parseCsrfToken(page.text);
      if (product === null || token === null) {
        this.unexpected('a product page without its cart ids', page);
        throw new StoreRejectedError(`ATB's page for "${line.product.name}" could not be read`);
      }
      if (!product.available) {
        throw new StoreRejectedError(`"${product.name}" is out of stock at ATB`);
      }

      const quantity = (held.get(product.productId) ?? 0) + line.quantity;
      // oxlint-disable-next-line no-await-in-loop
      const answer = await http.postJson(
        '/shop/cart/wquantity',
        {
          quantity: String(quantity),
          shopid: product.shopId,
          productid: product.productId,
          itemid: product.itemId ?? '',
          src: '',
          measure: product.measure === 'weight' ? 1 : 0,
        },
        token,
      );
      this.expectCartAnswer(answer, product, quantity);
      held.set(product.productId, quantity);
    }

    this.keep(context, http);
    return {
      status: STORE_ORDER_STATUS.InCart,
      externalId: null,
      externalUrl: `${ATB_ORIGIN}/shop/cart/index`,
    };
  }

  private async startSignIn(
    phone: string,
    context: StoreRequestContext,
  ): Promise<{ pending: unknown }> {
    const http = new AtbHttp(new CookieJar(), context.signal, this.fetcher);

    const page = await http.get(SIGN_IN_PATH);
    const form = parseForms(page.text).find((candidate) => candidate.action.includes('/phone'));
    if (form === undefined) {
      this.unexpected('a sign-in page without its phone form', page);
      throw new StoreRejectedError("ATB's sign-in page has changed; it cannot be used from here");
    }

    const fields = valuesOf(form);
    fields.phone = phone;
    fields.rawPhone = rawPhoneOf(phone);
    if ('referrer' in fields) fields.referrer = ATB_ORIGIN;

    const answer = await http.postForm(new URL(form.action, page.url), fields);
    const codeForm = findCodeForm(answer.text);
    if (codeForm === null) {
      this.unexpected('an answer to the phone without a form for the code', answer);
      throw new StoreRejectedError(signInMessage(answer.text) ?? 'ATB did not send a code');
    }

    const pending: AtbPending = {
      cookies: http.jar.toJSON(),
      action: new URL(codeForm.form.action, answer.url).href,
      fields: valuesOf(codeForm.form, codeForm.codeFields),
      codeFields: codeForm.codeFields,
    };
    return { pending };
  }

  private async confirmSignIn(
    value: unknown,
    code: string,
    context: StoreRequestContext,
  ): Promise<{ session: unknown }> {
    const pending = asPending(value);
    const http = new AtbHttp(CookieJar.from(pending.cookies), context.signal, this.fetcher);

    const fields = { ...pending.fields };
    if (pending.codeFields.length === 1) {
      fields[pending.codeFields[0] as string] = code;
    } else {
      pending.codeFields.forEach((name, index) => {
        fields[name] = code[index] ?? '';
      });
    }

    const answer = await http.postForm(pending.action, fields);
    if (answer.url.hostname === new URL(ATB_ORIGIN).hostname && answer.status < 400) {
      if (!isSignedIn(answer.text)) {
        this.unexpected('the site after sign-in, still offering the sign-in link', answer);
      }
      const session: AtbSession = { cookies: http.jar.toJSON() };
      return { session };
    }
    if (findCodeForm(answer.text) !== null) {
      throw new StoreWrongCodeError(signInMessage(answer.text) ?? 'ATB did not take the code');
    }
    this.unexpected('an answer to the code that is neither the site nor the code form', answer);
    throw new StoreRejectedError(signInMessage(answer.text) ?? 'ATB did not sign in');
  }

  /** What the user's cart holds already, by ATB's product id: an order adds to it. */
  private async cartQuantities(http: AtbHttp): Promise<Map<string, number>> {
    const answer = await http.get('/shop/cart/wcart', 'application/json');
    const held = new Map<string, number>();
    if (answer.status !== 200) return held;
    let cart: unknown;
    try {
      cart = JSON.parse(answer.text);
    } catch {
      this.unexpected('a cart that is not JSON', answer);
      return held;
    }
    if (!isRecord(cart)) return held;
    for (const entry of Object.values(cart)) {
      if (isRecord(entry) && entry.qty !== undefined && entry.code !== undefined) {
        const quantity = Number(entry.qty);
        if (Number.isFinite(quantity)) held.set(String(entry.code), quantity);
      }
    }
    return held;
  }

  /** The cart took the quantity, or says why not. */
  private expectCartAnswer(answer: AtbResponse, product: AtbProductPage, quantity: number): void {
    let body: unknown;
    try {
      body = JSON.parse(answer.text);
    } catch {
      body = undefined;
    }
    if (answer.status !== 200 || !isRecord(body)) {
      this.unexpected('a cart answer that is not JSON', answer);
      throw new StoreRejectedError(`ATB did not take "${product.name}" into the cart`);
    }
    const taken = Number(body.qty);
    if (Number.isFinite(taken) && taken < quantity) {
      throw new StoreRejectedError(
        `ATB took only ${taken} of "${product.name}" into the cart, not ${quantity}`,
      );
    }
  }

  /** The user's session where they linked one, else a guest's. */
  private session(context: StoreRequestContext): AtbHttp {
    const data = context.account?.data;
    const cookies = isRecord(data) ? data.cookies : undefined;
    return new AtbHttp(CookieJar.from(cookies), context.signal, this.fetcher);
  }

  /** Hands back cookies the store set or renewed, for the service to save. */
  private keep(context: StoreRequestContext, http: AtbHttp): void {
    if (context.account === null || !http.changed) return;
    const session: AtbSession = { cookies: http.jar.toJSON() };
    context.account.data = session;
    context.account.changed = true;
  }

  /** ATB's Russian pages for a reader of Russian, its Ukrainian ones for everyone else. */
  private base(context: StoreRequestContext): string {
    return localeLookupOrder(context.locale).includes('ru') ? '/ru' : '';
  }

  private productUrl(slug: string, context: StoreRequestContext): string {
    return `${this.base(context)}/product/${encodeURIComponent(slug)}`;
  }

  private expectPage(page: AtbResponse, what: string): void {
    if (page.status === 200) return;
    this.unexpected(`a ${what} page`, page);
    throw new StoreUnreachableError(`ATB answered ${page.status}`);
  }

  private fromListing(listing: AtbListing): StoreProduct {
    return {
      id: listing.slug,
      name: listing.name,
      brand: listing.brand,
      packageSize: packageSizeOf(listing.name, listing.measure),
      price: listing.price,
      currency: this.info.currency,
      imageUrl: listing.imageUrl,
      url: `${ATB_ORIGIN}/product/${encodeURIComponent(listing.slug)}`,
      available: listing.available,
    };
  }

  private fromPage(slug: string, page: AtbProductPage): StoreProduct {
    return {
      id: slug,
      name: page.name,
      brand: page.brand,
      packageSize: packageSizeOf(page.name, page.measure),
      // A product the shop does not sell now has no price on ATB's page: it is unavailable.
      price: page.price ?? 0,
      currency: this.info.currency,
      imageUrl: page.imageUrl,
      url: `${ATB_ORIGIN}/product/${encodeURIComponent(slug)}`,
      available: page.available,
    };
  }

  /**
   * A page that did not read as expected, logged by where it was and what it
   * said — with anything like a phone number blotted out, since a sign-in
   * page may repeat the number it texted.
   */
  private unexpected(what: string, page: AtbResponse): void {
    const forms = parseForms(page.text).map((form) => new URL(form.action, page.url).pathname);
    const message = signInMessage(page.text)?.replace(/\+?\d[\d\s()-]{5,}\d/g, '•••');
    this.logger.warn(
      `ATB answered with ${what}: ${page.status} ${page.url.host}${page.url.pathname}` +
        (forms.length > 0 ? `, forms to ${forms.join(', ')}` : '') +
        (message === undefined ? '' : `, saying "${message}"`),
    );
  }
}
