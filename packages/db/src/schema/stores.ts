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

/** Whether an account is linked, or a sign-in waits for the code from the store's SMS. */
export const STORE_ACCOUNT_STATUSES = ['pending', 'linked'] as const;
export type StoreAccountStatus = (typeof STORE_ACCOUNT_STATUSES)[number];

/**
 * A user's own account at a store that orders into it (ATB): one row per user
 * and store. A sign-in starts as `pending`, holding what the store's sign-in
 * needs to take the code from its SMS, and becomes `linked`, holding the
 * store's session — cookies, as the store set them.
 *
 * `secret` is that state encrypted by the backend (AES-256-GCM under
 * `STORE_SECRET_KEY`): whoever holds a session can order and see the account's
 * orders at the store, so it never sits here in the clear. The phone itself is
 * not kept; `label` shows it mostly hidden. The account is the user's, not the
 * household's: it goes with the user.
 */
export const storeAccounts = pgTable(
  'store_accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    status: text('status').$type<StoreAccountStatus>().notNull(),
    label: text('label').notNull(),
    secret: text('secret').notNull(),
    /** When a pending sign-in stops waiting for its code; null once linked. */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    linkedAt: timestamp('linked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    primaryKey({ name: 'store_accounts_pk', columns: [t.userId, t.provider] }),
    check('store_accounts_status_check', sql`status in (${inList(STORE_ACCOUNT_STATUSES)})`),
    check('store_accounts_pending_expires', sql`(status = 'pending') = (expires_at is not null)`),
  ],
);

export type StoreProductLinkRow = typeof storeProductLinks.$inferSelect;
export type StoreAccountRow = typeof storeAccounts.$inferSelect;
export type StoreOrderRow = typeof storeOrders.$inferSelect;
export type NewStoreOrderRow = typeof storeOrders.$inferInsert;
