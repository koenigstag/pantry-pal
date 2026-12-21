import {
  MAX_STORE_ORDER_QUANTITY,
  type StoreMinimumOrder,
  type StoreOrderDraft,
  type StoreOrderDraftLine,
  type StoreProduct,
} from '@pantry-pal/shared';
import type { PlaceStoreOrderDto } from '@pantry-pal/shared/dto';

/** One entry of the order form, as the user has it now. */
export interface OrderFormLine {
  draft: StoreOrderDraftLine;
  /** The product chosen: the suggestion until the user picks another. */
  product: StoreProduct | null;
  /** Packages of `product`. */
  quantity: number;
  /** Kept in the order. A line without a product cannot be. */
  included: boolean;
  /** The store refused this product when the order was sent: out of stock, or no longer sold. */
  refused: boolean;
}

const clampQuantity = (quantity: number): number =>
  Math.min(MAX_STORE_ORDER_QUANTITY, Math.max(1, Math.round(quantity)));

/**
 * The form as it opens: every suggestion kept, with as many packages as the
 * list says to buy — a guess the user corrects where a package holds several.
 */
export function initialLines(draft: StoreOrderDraft): OrderFormLine[] {
  return draft.lines.map((line) => ({
    draft: line,
    product: line.product,
    quantity: clampQuantity(line.quantity),
    included: line.product !== null,
    refused: false,
  }));
}

/** The line with another product: kept in the order, and no longer refused. */
export function withProduct(line: OrderFormLine, product: StoreProduct): OrderFormLine {
  return { ...line, product, included: true, refused: false };
}

export function withQuantity(line: OrderFormLine, quantity: number): OrderFormLine {
  return { ...line, quantity: clampQuantity(quantity) };
}

/** Marks the lines whose product the store refused. */
export function markRefused(
  lines: readonly OrderFormLine[],
  productIds: readonly string[],
): OrderFormLine[] {
  const refused = new Set(productIds);
  return lines.map((line) =>
    line.product !== null && refused.has(line.product.id) ? { ...line, refused: true } : line,
  );
}

/** A line that goes into the order: kept, with a product. */
export type OrderedLine = OrderFormLine & { product: StoreProduct };

/** The lines that go into the order. */
export function orderedLines(lines: readonly OrderFormLine[]): OrderedLine[] {
  return lines.filter((line): line is OrderedLine => line.included && line.product !== null);
}

/** The order's total in minor units, as the store priced the products when the form opened. */
export function totalOf(lines: readonly OrderFormLine[]): number {
  return orderedLines(lines).reduce((sum, line) => sum + line.product.price * line.quantity, 0);
}

/** Products the user may pick for a line without searching: the suggestion, then the other hits. */
export function suggestionsFor(line: OrderFormLine): StoreProduct[] {
  const seen = new Set<string>();
  return [line.product, line.draft.product, ...line.draft.alternatives].filter(
    (product): product is StoreProduct => {
      if (product === null || seen.has(product.id)) return false;
      seen.add(product.id);
      return true;
    },
  );
}

/** What the server is sent. The store prices it again itself. */
export function toOrderDto(
  id: string,
  provider: string,
  lines: readonly OrderFormLine[],
  comment: string,
): PlaceStoreOrderDto {
  const note = comment.trim();
  return {
    id,
    // A code the server listed as one of its stores: it checks it itself.
    provider: provider as PlaceStoreOrderDto['provider'],
    lines: orderedLines(lines).map((line) => ({
      entryId: line.draft.entryId,
      productId: line.product.id,
      quantity: line.quantity,
    })),
    ...(note !== '' && { comment: note }),
  };
}

/**
 * How much more the order needs for the store's minimum, counting what the
 * user's cart there holds already; `null` when it reaches it, or the store has
 * none. Minor units.
 */
export function shortOfMinimum(minimum: StoreMinimumOrder | null, total: number): number | null {
  if (minimum === null) return null;
  const short = minimum.amount - minimum.inStoreCart - total;
  return short > 0 ? short : null;
}
