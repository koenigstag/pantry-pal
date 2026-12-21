import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';

import type { Database } from '../client';
import {
  storeAccounts,
  storeOrders,
  storeProductLinks,
  type StoreAccountRow,
  type NewStoreOrderRow,
  type StoreOrderRow,
  type StoreProductLinkRow,
} from '../schema';

/** One item's product at a store. */
export interface StoreProductLinkInput {
  itemId: string;
  productId: string;
}

/**
 * What each item was last ordered as, per store: the order form's first
 * suggestion. Every method is scoped by household.
 */
export class StoreProductLinksRepository {
  constructor(private readonly db: Database) {}

  /** The links of these items at this store; items never ordered there have none. */
  forItems(
    householdId: string,
    provider: string,
    itemIds: readonly string[],
  ): Promise<StoreProductLinkRow[]> {
    if (itemIds.length === 0) return Promise.resolve([]);

    return this.db
      .select()
      .from(storeProductLinks)
      .where(
        and(
          eq(storeProductLinks.householdId, householdId),
          eq(storeProductLinks.provider, provider),
          inArray(storeProductLinks.itemId, [...itemIds]),
        ),
      );
  }

  /** Records what each item was ordered as, replacing what it was before. One statement. */
  async save(
    householdId: string,
    provider: string,
    links: readonly StoreProductLinkInput[],
  ): Promise<void> {
    if (links.length === 0) return;

    await this.db
      .insert(storeProductLinks)
      .values(links.map((link) => ({ ...link, householdId, provider })))
      .onConflictDoUpdate({
        target: [storeProductLinks.itemId, storeProductLinks.provider],
        set: { productId: sql`excluded.product_id`, updatedAt: sql`now()` },
      });
  }
}

/** The fields of an order that change once the store has answered. */
export type StoreOrderOutcome = Pick<
  StoreOrderRow,
  'status' | 'externalId' | 'externalUrl' | 'failure'
>;

/** Orders sent to stores. Every method is scoped by household. */
export class StoreOrdersRepository {
  constructor(private readonly db: Database) {}

  async findById(householdId: string, id: string): Promise<StoreOrderRow | undefined> {
    const [row] = await this.db
      .select()
      .from(storeOrders)
      .where(and(eq(storeOrders.householdId, householdId), eq(storeOrders.id, id)))
      .limit(1);

    return row;
  }

  /**
   * Records an order under the client's id, or does nothing when that id is
   * taken already: the request was sent twice. Returns the row it wrote, or
   * `undefined` for a replay, which the caller then reads.
   */
  async create(
    row: Omit<NewStoreOrderRow, 'createdAt' | 'updatedAt'>,
  ): Promise<StoreOrderRow | undefined> {
    const [created] = await this.db
      .insert(storeOrders)
      .values(row)
      .onConflictDoNothing({ target: storeOrders.id })
      .returning();

    return created;
  }

  /** What the store answered. */
  async settle(
    householdId: string,
    id: string,
    outcome: StoreOrderOutcome,
  ): Promise<StoreOrderRow | undefined> {
    const [row] = await this.db
      .update(storeOrders)
      .set(outcome)
      .where(and(eq(storeOrders.householdId, householdId), eq(storeOrders.id, id)))
      .returning();

    return row;
  }

  /** A list's orders, newest first. */
  forList(householdId: string, listId: string, limit: number): Promise<StoreOrderRow[]> {
    return this.db
      .select()
      .from(storeOrders)
      .where(and(eq(storeOrders.householdId, householdId), eq(storeOrders.listId, listId)))
      .orderBy(desc(storeOrders.createdAt), desc(storeOrders.id))
      .limit(limit);
  }
}

/**
 * Users' own accounts at stores (`store_accounts`). The secret is opaque here:
 * the backend encrypts it before it arrives and decrypts it after.
 */
export class StoreAccountsRepository {
  constructor(private readonly db: Database) {}

  async find(userId: string, provider: string): Promise<StoreAccountRow | undefined> {
    const [row] = await this.db
      .select()
      .from(storeAccounts)
      .where(and(eq(storeAccounts.userId, userId), eq(storeAccounts.provider, provider)))
      .limit(1);

    return row;
  }

  /** The user's linked accounts, by store. Pending sign-ins are left out. */
  listLinked(userId: string): Promise<StoreAccountRow[]> {
    return this.db
      .select()
      .from(storeAccounts)
      .where(and(eq(storeAccounts.userId, userId), eq(storeAccounts.status, 'linked')))
      .orderBy(asc(storeAccounts.provider));
  }

  /**
   * A sign-in waiting for its code, in place of whatever the user had at that
   * store: starting a sign-in again replaces the one before, and a linked
   * account the user signs in to again is replaced once the code is taken.
   */
  async savePending(
    userId: string,
    provider: string,
    { label, secret, expiresAt }: { label: string; secret: string; expiresAt: Date },
  ): Promise<void> {
    await this.db
      .insert(storeAccounts)
      .values({ userId, provider, status: 'pending', label, secret, expiresAt })
      .onConflictDoUpdate({
        target: [storeAccounts.userId, storeAccounts.provider],
        set: {
          status: 'pending',
          label,
          secret,
          expiresAt,
          linkedAt: null,
          updatedAt: sql`now()`,
        },
      });
  }

  /** The account linked: the store's session, encrypted. */
  async saveLinked(
    userId: string,
    provider: string,
    { label, secret }: { label: string; secret: string },
  ): Promise<StoreAccountRow> {
    const [row] = await this.db
      .insert(storeAccounts)
      .values({ userId, provider, status: 'linked', label, secret, linkedAt: sql`now()` })
      .onConflictDoUpdate({
        target: [storeAccounts.userId, storeAccounts.provider],
        set: {
          status: 'linked',
          label,
          secret,
          expiresAt: null,
          linkedAt: sql`now()`,
          updatedAt: sql`now()`,
        },
      })
      .returning();
    if (row === undefined) throw new Error('Upsert returned no row');
    return row;
  }

  /** The session as the store left it after a call: cookies it set or renewed. Linked accounts only. */
  async updateSecret(userId: string, provider: string, secret: string): Promise<void> {
    await this.db
      .update(storeAccounts)
      .set({ secret })
      .where(
        and(
          eq(storeAccounts.userId, userId),
          eq(storeAccounts.provider, provider),
          eq(storeAccounts.status, 'linked'),
        ),
      );
  }

  /** Forgets the account, or a sign-in in progress. Returns whether there was one. */
  async delete(userId: string, provider: string): Promise<boolean> {
    const rows = await this.db
      .delete(storeAccounts)
      .where(and(eq(storeAccounts.userId, userId), eq(storeAccounts.provider, provider)))
      .returning({ provider: storeAccounts.provider });
    return rows.length > 0;
  }
}
