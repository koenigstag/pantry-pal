import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsPositive,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  ValidateNested,
} from 'class-validator';

import {
  MAX_SHOPPING_LIST_BATCH,
  MAX_STORE_ORDER_COMMENT_LENGTH,
  MAX_STORE_ORDER_QUANTITY,
  MAX_STORE_PRODUCT_ID_LENGTH,
  MAX_STORE_QUERY_LENGTH,
  STORE_PROVIDERS,
  STORE_SIGN_IN_CODE_PATTERN,
  UA_PHONE_PATTERN,
  type StoreProviderCode,
} from '../constants';
import { IsNullable, IsOmittable, Trim } from './decorators';

/**
 * Which store a list is ordered from, or `null` for none. A provider this
 * server does not offer is refused by the service, since the DTO only knows
 * which ones exist.
 */
export class SetShoppingListStoreDto {
  @IsNullable()
  @IsIn(STORE_PROVIDERS)
  provider!: StoreProviderCode | null;
}

/** `GET .../stores/:provider/products?q=`: what to look for in a store's catalog. */
export class SearchStoreProductsQueryDto {
  @Trim()
  @IsString()
  @Length(1, MAX_STORE_QUERY_LENGTH)
  q!: string;
}

/** One entry of a list, ordered as one of the store's products. */
export class StoreOrderLineDto {
  @IsUUID()
  entryId!: string;

  /** The store's id for it, as a search or the order form gave it. */
  @IsString()
  @Length(1, MAX_STORE_PRODUCT_ID_LENGTH)
  productId!: string;

  /** How many packages. */
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(MAX_STORE_ORDER_QUANTITY)
  quantity!: number;
}

/** Repeated entries would order one thing twice: compared by entry, whatever else a row says. */
function entryOf(line: unknown): unknown {
  return typeof line === 'object' && line !== null && 'entryId' in line ? line.entryId : line;
}

/**
 * The order form, sent: the entries to order, each as one of the store's
 * products. The server prices them from the store itself, never from the
 * client, and sends the order to the list's store.
 *
 * `id` is made by the client, once per order: sending the same order again —
 * after a response lost on the way — answers with the order as it stands
 * rather than ordering a second time. A new attempt after a refusal takes a
 * new id.
 */
export class PlaceStoreOrderDto {
  @IsUUID()
  id!: string;

  /**
   * The store the form was filled for. The list's store must still be this one
   * (409 otherwise): the product ids are that store's.
   */
  @IsIn(STORE_PROVIDERS)
  provider!: StoreProviderCode;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_SHOPPING_LIST_BATCH)
  @ArrayUnique(entryOf, { message: 'lines must not repeat an entry' })
  @ValidateNested({ each: true })
  @Type(() => StoreOrderLineDto)
  lines!: StoreOrderLineDto[];

  /** A note for the store: where to leave it, what to replace a missing product with. */
  @IsOmittable()
  @Trim()
  @IsString()
  @Length(0, MAX_STORE_ORDER_COMMENT_LENGTH)
  comment?: string;
}

/** Starts linking the caller's account at a store that signs in by phone: the store texts a code. */
export class StartStoreSignInDto {
  @Trim()
  @IsString()
  @Matches(UA_PHONE_PATTERN, { message: 'phone must be +380 and nine digits' })
  phone!: string;
}

/** The code from the store's SMS, which finishes linking the account. */
export class ConfirmStoreSignInDto {
  @Trim()
  @IsString()
  @Matches(STORE_SIGN_IN_CODE_PATTERN, { message: 'code must be the digits from the SMS' })
  code!: string;
}
