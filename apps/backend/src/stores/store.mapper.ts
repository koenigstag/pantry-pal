import type { StoreOrderRow } from '@pantry-pal/db';
import type { StoreOrder } from '@pantry-pal/shared';

export function toStoreOrder(row: StoreOrderRow): StoreOrder {
  return {
    id: row.id,
    householdId: row.householdId,
    listId: row.listId,
    provider: row.provider,
    status: row.status,
    externalId: row.externalId,
    externalUrl: row.externalUrl,
    lines: row.lines,
    total: row.total,
    currency: row.currency,
    failure: row.failure,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
