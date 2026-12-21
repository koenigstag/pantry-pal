/**
 * Drizzle table definitions, one file per aggregate, re-exported here so that
 * `drizzle.config.ts` and `createDatabase()` both see the whole schema through
 * a single import.
 *
 * Export order follows the foreign-key graph (an item's units after the item): `units`, `categories`, `ingredients`, `users`
 * and the default storage spaces depend on no household, everything else builds
 * on `households`.
 *
 * Value sets (roles, statuses, event types, unit kinds) are not defined here:
 * they live in `@pantry-pal/shared`, because the request DTOs and the frontend
 * need the same lists the CHECK constraints are generated from.
 */
export * from './units';
export * from './categories';
export * from './ingredients';
export * from './users';
export * from './default-locations';
export * from './households';
export * from './locations';
export * from './products';
export * from './shopping-lists';
export * from './items';
export * from './sub-items';
export * from './item-events';
export * from './shopping-list-entries';
export * from './stores';
export * from './oauth';
export * from './push';
export * from './recipes';
