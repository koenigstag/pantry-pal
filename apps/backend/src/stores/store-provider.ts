import type { StoreProduct, StoreProviderCode, StoreProviderInfo } from '@pantry-pal/shared';

/** What every provider call is told about who it is for. */
export interface StoreRequestContext {
  /** The user's language, a BCP 47 tag: product names in it, where the store has them. */
  locale: string;
  /** Cancels the call once it has taken too long; providers pass it on to `fetch`. */
  signal: AbortSignal;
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
  /** The store's number for the order. */
  externalId: string;
  /** Where the store shows it, if it does. */
  externalUrl: string | null;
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
  readonly info: StoreProviderInfo;

  /** The store's best matches for `query`, best first, at most `limit` of them. */
  search(query: string, limit: number, context: StoreRequestContext): Promise<StoreProduct[]>;

  /**
   * The products these ids name, as the store has them now — price and
   * availability included. An id the store does not know is left out.
   */
  products(ids: readonly string[], context: StoreRequestContext): Promise<StoreProduct[]>;

  /**
   * Sends an order; resolves once the store took it.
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
