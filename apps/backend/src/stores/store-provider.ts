import type {
  STORE_ORDER_STATUS,
  StoreMinimumOrder,
  StoreProduct,
  StoreProviderCode,
  StoreProviderInfo,
} from '@pantry-pal/shared';

/**
 * The user's own session at a store that orders into their account: opaque to
 * everything but its provider, and stored encrypted (`SecretBox`). A provider
 * that renews it — a cookie the store set or refreshed — replaces `data` and
 * sets `changed`, and the service saves it.
 */
export interface StoreAccountSession {
  data: unknown;
  changed: boolean;
}

/** What every provider call is told about who it is for. */
export interface StoreRequestContext {
  /** The user's language, a BCP 47 tag: product names in it, where the store has them. */
  locale: string;
  /** Cancels the call once it has taken too long; providers pass it on to `fetch`. */
  signal: AbortSignal;
  /**
   * The user's session at the store, where it orders into the user's own
   * account and they linked it; `null` otherwise. Searching may use it, for the
   * prices of the user's own branch; placing an order needs it.
   */
  account: StoreAccountSession | null;
}

/** One product of an order, as the store priced it a moment ago. */
export interface ProviderOrderLine {
  product: StoreProduct;
  quantity: number;
}

/** An order, as a provider is asked to send it. */
export interface ProviderOrder {
  /**
   * Ours, the same every time this order is sent: a provider whose store takes
   * an idempotency key passes it on, so a retry never orders twice.
   */
  id: string;
  lines: ProviderOrderLine[];
  /** Minor units: the lines' prices times their quantities. */
  total: number;
  comment: string | null;
  /** Who is ordering, as the household knows them: a display name, never an email. */
  customerName: string;
}

/** What a store answered when it took an order. */
export interface ProviderOrderReceipt {
  /**
   * `placed`: the store took the order. `in-cart`: it waits in the user's own
   * cart at the store, for them to finish on the store's site.
   */
  status: typeof STORE_ORDER_STATUS.Placed | typeof STORE_ORDER_STATUS.InCart;
  /** The store's number for the order, once it has one. */
  externalId: string | null;
  /** Where the store shows it — the order, or the cart to finish it in. */
  externalUrl: string | null;
}

/**
 * Signing in to a store by phone, for a store that orders into the user's own
 * account. The store texts a code; the user types it into the app. What
 * happens between `start` and `confirm` is the provider's, kept by the service,
 * encrypted, for `STORE_SIGN_IN_MINUTES`.
 */
export interface StoreSignIn {
  /** Asks the store to text a code to `phone` (`+380…`). Answers with what `confirm` needs. */
  start(phone: string, context: StoreRequestContext): Promise<{ pending: unknown }>;
  /**
   * Finishes the sign-in with the code from the SMS, and answers with the
   * user's session at the store. A code the store does not take throws
   * `StoreWrongCodeError`.
   */
  confirm(
    pending: unknown,
    code: string,
    context: StoreRequestContext,
  ): Promise<{ session: unknown }>;
}

/**
 * One online store: how its catalog is searched, and how an order is sent to
 * it. Each lives in `providers/`, and `StoreProviders` offers those that
 * `STORE_PROVIDERS` enables.
 *
 * A provider speaks the store's language and nothing of the household's: it
 * gets search text, product ids and an order, never items, lists or members.
 * The rules — whose list, which entries, remembered products, ticking what was
 * ordered — stay in `StoresService`, the same for every store.
 *
 * Errors: a store that answers with a refusal throws `StoreRejectedError`, one
 * that cannot be reached or does not answer in time `StoreUnreachableError`.
 * Anything else is a bug, and surfaces as a 500.
 */
export interface StoreProvider {
  readonly code: StoreProviderCode;
  /** `requiresAccount` exactly when the provider has `signIn`. */
  readonly info: StoreProviderInfo;
  /** For a store that orders into the user's own account, which they link by signing in. */
  readonly signIn?: StoreSignIn;

  /** The store's best matches for `query`, best first, at most `limit` of them. */
  search(query: string, limit: number, context: StoreRequestContext): Promise<StoreProduct[]>;

  /**
   * The products these ids name, as the store has them now — price and
   * availability included. An id the store does not know is left out.
   */
  products(ids: readonly string[], context: StoreRequestContext): Promise<StoreProduct[]>;

  /**
   * The store's minimum order for the user, and what their cart there holds
   * already, for the order form to warn about; `null` where there is none.
   * Only a warning, so a failure here is the service's to swallow.
   */
  orderMinimum?(context: StoreRequestContext): Promise<StoreMinimumOrder | null>;

  /**
   * Sends an order; resolves once the store took it, or holds it in the user's
   * cart there. Where the store needs the user's account, a session missing or
   * no longer signed in throws `StoreAccountRequiredError`.
   *
   * Orders are paid on delivery, never online — the user's decision: a
   * provider that checks out picks payment on receipt, and a store whose
   * checkout takes only online payment cannot be ordered from this way.
   */
  placeOrder(order: ProviderOrder, context: StoreRequestContext): Promise<ProviderOrderReceipt>;
}

/** The store answered, and said no: out of stock, below its minimum, outside its area. */
export class StoreRejectedError extends Error {
  override readonly name = 'StoreRejectedError';
}

/** The store could not be reached, or did not answer in time. */
export class StoreUnreachableError extends Error {
  override readonly name = 'StoreUnreachableError';
}

/** The store needs the user's own account, and the session is missing or no longer signed in. */
export class StoreAccountRequiredError extends Error {
  override readonly name = 'StoreAccountRequiredError';
}

/** The store did not take the code from its SMS. */
export class StoreWrongCodeError extends Error {
  override readonly name = 'StoreWrongCodeError';
}
