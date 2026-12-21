import type {
  Household,
  HouseholdMember,
  PantryItem,
  PantryLocation,
  ShoppingList,
  ShoppingListEntry,
} from '@pantry-pal/shared';

/**
 * Everything a service can announce. The gateway maps each to a socket event
 * and a room; services never touch sockets themselves.
 */
export type DomainChange =
  | { readonly type: 'item.created'; readonly item: PantryItem }
  | { readonly type: 'item.updated'; readonly item: PantryItem }
  | { readonly type: 'item.deleted'; readonly householdId: string; readonly id: string }
  | { readonly type: 'location.created'; readonly location: PantryLocation }
  | { readonly type: 'location.updated'; readonly location: PantryLocation }
  | { readonly type: 'location.deleted'; readonly householdId: string; readonly id: string }
  | {
      readonly type: 'locations.reordered';
      readonly householdId: string;
      readonly locations: PantryLocation[];
    }
  | {
      readonly type: 'locations.upserted';
      readonly householdId: string;
      readonly locations: PantryLocation[];
    }
  | { readonly type: 'household.updated'; readonly household: Household }
  | { readonly type: 'household.deleted'; readonly householdId: string }
  | { readonly type: 'member.added'; readonly member: HouseholdMember }
  | { readonly type: 'member.updated'; readonly member: HouseholdMember }
  | { readonly type: 'member.removed'; readonly householdId: string; readonly userId: string }
  | { readonly type: 'shopping-list.created'; readonly list: ShoppingList }
  | { readonly type: 'shopping-list.updated'; readonly list: ShoppingList }
  | { readonly type: 'shopping-list.deleted'; readonly householdId: string; readonly id: string }
  | {
      readonly type: 'shopping-lists.upserted';
      readonly householdId: string;
      readonly lists: ShoppingList[];
    }
  | {
      readonly type: 'shopping-list-entries.upserted';
      readonly householdId: string;
      readonly entries: ShoppingListEntry[];
      /** The items the entries name, which clients may not hold: a used-up one is off the shelf. */
      readonly items: PantryItem[];
    }
  | {
      readonly type: 'shopping-list-entries.deleted';
      readonly householdId: string;
      readonly ids: string[];
    }
  /** Recipes are served in each reader's language, so only the household is named. */
  | { readonly type: 'recipes.changed'; readonly householdId: string }
  /** A list bound to an online store, or unbound: not part of the list's wire shape. */
  | {
      readonly type: 'shopping-list.store-changed';
      readonly householdId: string;
      readonly listId: string;
      readonly provider: string | null;
    }
  /** Signed out, or its refresh token was reused: close the sockets it opened. */
  | { readonly type: 'session.revoked'; readonly userId: string; readonly sessionId: string };
