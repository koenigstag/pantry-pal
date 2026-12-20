import { STORE_ORDER_STATUSES, type StoreOrderStatus } from '@pantry-pal/shared';
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { inList } from './_sql';
import { households } from './households';
import { items } from './items';
import { shoppingLists } from './shopping-lists';
import { users } from './users';

/*
 * Ordering shopping lists from online stores. A list names its store in
 * `shopping_lists.store_provider`; these tables remember what each item was
 * ordered as, and the orders sent.
 */

/**
 * The product of a store an item was last ordered as, so the next order form
 * suggests it again: one row per item and store, replaced by every order. The
 * product id is the store's own, opaque to everything but its provider.
 */
export const storeProductLinks = pgTable(
  'store_product_links',
  {
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    /** Must belong to the same household: see `store_product_links_item_household_fk`. */
    itemId: uuid('item_id').notNull(),
    provider: text('provider').notNull(),
    productId: text('product_id').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    primaryKey({ name: 'store_product_links_pk', columns: [t.itemId, t.provider] }),
    /** Tenancy by key, as for entries. Items are only soft-deleted, so it cascades with the household. */
    foreignKey({
      name: 'store_product_links_item_household_fk',
      columns: [t.householdId, t.itemId],
      foreignColumns: [items.householdId, items.id],
    }).onDelete('cascade'),
  ],
);

/** What an order holds, per product, priced as the store priced it when it was sent. */
export interface StoreOrderLineRecord {
  entryId: string;
  itemId: string;
  productId: string;
  name: string;
  packageSize: string | null;
  quantity: number;
  /** Per package, in minor units. */
  price: number;
}

/**
 * An order sent to a store from a shopping list.
 *
 * The id is the client's, so a request sent twice finds the order it made the
 * first time instead of ordering again. A row is written as `sending` before
 * the store is called, and committed, so an order the store may have taken is
 * never lost; it becomes `placed` or `failed` once the store answers. One that
 * stays `sending` was cut off midway — the server stopped — and its fate is
 * the store's to tell.
 *
 * Lines are a JSON copy rather than rows: an order records what was sent,
 * names and prices included, even after the items or the catalog change.
 */
export const storeOrders = pgTable(
  'store_orders',
  {
    id: uuid('id').primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    /** Must belong to the same household: see `store_orders_list_household_fk`. */
    listId: uuid('list_id').notNull(),
    provider: text('provider').notNull(),
    status: text('status').$type<StoreOrderStatus>().notNull(),
    externalId: text('external_id'),
    externalUrl: text('external_url'),
    lines: jsonb('lines').$type<StoreOrderLineRecord[]>().notNull(),
    /** Minor units of `currency`. */
    total: integer('total').notNull(),
    currency: text('currency').notNull(),
    failure: text('failure'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    /** Lists are soft-deleted, so this cascades only with the household. */
    foreignKey({
      name: 'store_orders_list_household_fk',
      columns: [t.householdId, t.listId],
      foreignColumns: [shoppingLists.householdId, shoppingLists.id],
    }).onDelete('cascade'),
    /** A list's orders, newest first. */
    index('store_orders_list_idx').on(t.householdId, t.listId, t.createdAt),
    check('store_orders_status_check', sql`status in (${inList(STORE_ORDER_STATUSES)})`),
    check('store_orders_total_nonnegative', sql`total >= 0`),
    check('store_orders_currency_format', sql`currency ~ '^[A-Z]{3}$'`),
  ],
);

export type StoreProductLinkRow = typeof storeProductLinks.$inferSelect;
export type StoreOrderRow = typeof storeOrders.$inferSelect;
export type NewStoreOrderRow = typeof storeOrders.$inferInsert;
