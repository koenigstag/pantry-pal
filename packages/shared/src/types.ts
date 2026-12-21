import type {
  ASSISTANT_ACTION,
  CookSkipReason,
  HOUSEHOLD_ROLE,
  ImportSkipReason,
  ImportSource,
  ITEM_EVENT_TYPE,
  ITEM_STATUS,
  PushTopic,
  StoreMatch,
  StoreOrderStatus,
  SUPPORTED_LOCALES,
  UNIT_KINDS,
  UNIT_SYSTEM_PREFERENCES,
  UNIT_SYSTEMS,
} from './constants';

export type UnitKind = (typeof UNIT_KINDS)[number];
export type UnitSystem = (typeof UNIT_SYSTEMS)[number];
export type UnitSystemPreference = (typeof UNIT_SYSTEM_PREFERENCES)[number];
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export type HouseholdRole = (typeof HOUSEHOLD_ROLE)[keyof typeof HOUSEHOLD_ROLE];
export type ItemStatus = (typeof ITEM_STATUS)[keyof typeof ITEM_STATUS];
export type ItemEventType = (typeof ITEM_EVENT_TYPE)[keyof typeof ITEM_EVENT_TYPE];

/*
 * Wire types.
 *
 * Instants are ISO-8601 strings rather than `Date`: JSON has no date type, so a
 * `Date` here would be a lie on the frontend after `JSON.parse`. Calendar dates
 * (expiry, opened) are plain `YYYY-MM-DD` strings — a carton expires on a day,
 * not at an instant, so they carry no time zone to misread.
 */

/** The caller, as `GET /me` reports it. */
export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  unitSystem: UnitSystemPreference;
  timezone: string;
  /** A BCP 47 tag, such as `en-GB`: the UI language when it is one of `SUPPORTED_LOCALES`. */
  locale: string;
  /**
   * `YYYY-MM-DD`, or `null` until the user gives it. Only the user sees it:
   * household members get a `HouseholdMember`, which leaves it out.
   */
  birthDate: string | null;
  /**
   * Whether the account signs in with a password. Accounts made by the
   * development sign-in have none until an administrator sets one, so they have
   * no password to change either.
   */
  hasPassword: boolean;
}

/**
 * What sign-up, sign-in and refresh answer with.
 *
 * The access token is a short-lived JWT, sent as `Authorization: Bearer` and in
 * the socket handshake. The refresh token is a JWT too, signed with a different
 * secret, but clients should treat both as opaque. The refresh token is single-use:
 * each refresh replaces it, and presenting a replaced one ends the session.
 */
export interface AuthSession {
  user: CurrentUser;
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  /** Pushed out by every refresh, so a session in use does not expire. */
  refreshTokenExpiresAt: string;
}

/** A row of the `units` lookup table. */
export interface Unit {
  /** Unambiguous by design: `fl_oz_us` and `fl_oz_uk` differ by 4%. */
  code: string;
  /** Rendered verbatim: `ml`, `fl oz`. */
  label: string;
  kind: UnitKind;
  system: UnitSystem;
  /** To the base unit of its kind (g, ml, pcs). Nothing converts with it yet. */
  factor: number;
}

/** A row of the `categories` lookup table: _what_ a thing is, as a location is where. */
export interface Category {
  /** Stable, since items reference it. Lowercase words joined by hyphens: `personal-care`. */
  code: string;
  /** English. The frontend shows its catalog's name for a code it knows, and this otherwise. */
  label: string;
  /** Ascending: the order pickers list categories in. */
  sortOrder: number;
  /**
   * Food or drink. Items in the category are the same, except in the default
   * category (`other`), where this is only where a new item starts.
   */
  isEdible: boolean;
}

/**
 * A storage space every new household starts with, as the admin API shows it.
 * The household gets a copy named in its creator's language, and owns it from
 * then on: changing a default never reaches an existing household.
 */
export interface DefaultLocation {
  /** Stable: translations reference it. Lowercase words joined by hyphens: `spices`. */
  code: string;
  /** English: the name wherever no translation applies. */
  name: string;
  icon: string | null;
  /** The new household's fallback location. Exactly one default is. */
  isFallback: boolean;
  /**
   * Names by BCP 47 tag. A household takes its creator's exact tag, else that
   * tag's language, else `name` — so most keys are languages (`fr`), and a
   * regional key (`fr-CA`) exists only where the wording differs.
   */
  translations: Record<string, string>;
}

export interface Household {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A household as one member sees it. The role differs per member, which is why
 * broadcasts carry a plain `Household` instead.
 */
export interface UserHousehold extends Household {
  role: HouseholdRole;
}

export interface HouseholdMember {
  householdId: string;
  userId: string;
  email: string;
  displayName: string;
  role: HouseholdRole;
  joinedAt: string;
}

/**
 * Named `PantryLocation` rather than `Location`, which would shadow the DOM's
 * `window.location` type in the frontend.
 */
export interface PantryLocation {
  id: string;
  householdId: string;
  name: string;
  icon: string | null;
  /** Ascending. Dense (0..n-1) after a reorder; new locations append. */
  sortOrder: number;
  /**
   * The household's one fallback location ("Other"): it cannot be renamed or
   * deleted, and a deleted location's items move to it unless told otherwise.
   */
  isFallback: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * One unit of an item: a carton, a tube, a blister. An item's units can differ —
 * one opened and half used, the others sealed with a later printed date — so
 * each has dates and a fill level of its own.
 */
export interface SubItem {
  id: string;
  /** The printed date, `YYYY-MM-DD`. */
  expiresAt: string | null;
  openedAt: string | null;
  /** The "12M" symbol on cosmetics and syrups, in days. */
  periodAfterOpeningDays: number | null;
  /**
   * The earlier of the printed date and `openedAt + periodAfterOpeningDays`,
   * computed by the database. **Read this for expiry status, never `expiresAt`.**
   */
  effectiveExpiresAt: string | null;
  /**
   * How much is left, in percent: `FULL_FILL_PERCENT` down to `MIN_FILL_PERCENT`.
   * Below full, the unit has been opened. An empty one is used up instead.
   */
  fillPercent: number;
  /**
   * `active` for every unit the server sends: one used up, thrown out or
   * deleted leaves its item's list. The offline mirror marks one `consumed` or
   * `discarded` until the server has taken that change.
   */
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Things of one kind in one place — milk in the fridge — as a whole: what they
 * are, how many, and the dates of the one to use first. Each unit is a
 * `SubItem`.
 */
export interface PantryItem {
  id: string;
  householdId: string;
  locationId: string;
  /** The catalog product this batch is an instance of, if any. */
  productId: string | null;
  name: string;
  /** A `Category.code`. */
  category: string;
  /**
   * Food or drink: the category's `isEdible`, except in the default category
   * (`other`), where each item is set on its own.
   */
  isEdible: boolean;
  /**
   * What the item is, whatever it is called: an `Ingredient.id` such as
   * `en:whole-milk`, which recipes name too. `null` until the user says.
   */
  ingredientId: string | null;
  /**
   * How many, as a whole number: its active units. A fractional amount is a
   * size: `1 × 1.5 kg`.
   */
  quantity: number;
  /** The `Unit.code` of a count unit: what is counted, such as `pcs`, `bottle` or `can`. */
  unit: string;
  /** What is inside one, e.g. `300` for a 300 ml can. A unit of any kind. */
  sizeValue: number | null;
  sizeUnit: string | null;
  /*
   * The four dates below are the item's lead unit's: the active unit that
   * expires first — or, with none active, the unit changed last, so an item
   * used up keeps showing the dates it had. See `leadSubItem`.
   */
  /** The printed date, `YYYY-MM-DD`. */
  expiresAt: string | null;
  openedAt: string | null;
  /** The "12M" symbol on cosmetics and syrups, in days. */
  periodAfterOpeningDays: number | null;
  /**
   * The earlier of the printed date and `openedAt + periodAfterOpeningDays`,
   * computed by the database. **Read this for expiry status, never `expiresAt`**
   * — an opened jar would otherwise report fresh until its printed date.
   */
  effectiveExpiresAt: string | null;
  /**
   * Its units on the shelf, oldest first: every active one. An item used up or
   * thrown out as a whole keeps its units, so restoring it brings them back.
   */
  subItems: SubItem[];
  notes: string | null;
  status: ItemStatus;
  /**
   * The shopping list the item goes on by itself when it runs out — used up,
   * thrown out, or down to zero — or `null` for none.
   */
  defaultShoppingListId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExpiryStatus = 'fresh' | 'expiring-soon' | 'expired' | 'unknown';

/** A named list of things a household means to buy. */
export interface ShoppingList {
  id: string;
  householdId: string;
  name: string;
  /** Ascending: the order lists are shown in. A new list appends. */
  sortOrder: number;
  /**
   * When the list was archived, or `null` while it is in use. An archived list
   * is frozen: nothing is added to it or changed on it — not even by an item
   * running out that has it as its default — until it is restored, and clients
   * show it only where lists are managed.
   */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * An item on a shopping list, and how many to buy. It names the item rather
 * than copying it, so putting the shopping away restocks that same item — even
 * one used up meanwhile. An item is on a list at most once.
 */
export interface ShoppingListEntry {
  id: string;
  householdId: string;
  listId: string;
  itemId: string;
  /** How many to buy, counted in the item's own unit. */
  quantity: number;
  /** When it was ticked off while shopping; `null` while it is still to buy. */
  checkedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Entries a write created or changed, with the items they name. */
export interface ShoppingListEntriesChange {
  entries: ShoppingListEntry[];
  /**
   * The items the entries name, whatever their status. An item used up or
   * thrown out is off the shelf, so it is not among the active items a client
   * holds, and the entry would have nothing to show without it.
   */
  items: PantryItem[];
}

/** A household's shopping lists, in display order, with everything on them. */
export interface ShoppingLists extends ShoppingListEntriesChange {
  lists: ShoppingList[];
}

/* Socket payloads. */

export interface PantrySnapshotPayload {
  householdId: string;
  /** Active items only, most urgent first. */
  items: PantryItem[];
  locations: PantryLocation[];
  shopping: ShoppingLists;
  serverTime: string;
}

export interface PantryItemPayload {
  item: PantryItem;
}

export interface PantryItemDeletedPayload {
  householdId: string;
  id: string;
}

export interface PantryLocationPayload {
  location: PantryLocation;
}

export interface PantryLocationDeletedPayload {
  householdId: string;
  id: string;
}

export interface PantryLocationsReorderedPayload {
  householdId: string;
  /** Every active location, in the new order. */
  locations: PantryLocation[];
}

/**
 * The locations editor saved: renames, additions, deletions and the new order
 * arrive as one list, so no client renders a half-applied edit. Items moved out
 * of a deleted location are announced separately, as item updates.
 */
export interface PantryLocationsUpsertedPayload {
  householdId: string;
  /** Every active location, in the new order. Replaces the client's list. */
  locations: PantryLocation[];
}

export interface HouseholdPayload {
  household: Household;
}

export interface HouseholdDeletedPayload {
  householdId: string;
}

export interface HouseholdMemberPayload {
  member: HouseholdMember;
}

export interface HouseholdMemberRemovedPayload {
  householdId: string;
  userId: string;
}

export interface ShoppingListPayload {
  list: ShoppingList;
}

/**
 * A list was deleted, and every entry on it with it. Items that went on it by
 * default are announced separately, as item updates.
 */
export interface ShoppingListDeletedPayload {
  householdId: string;
  id: string;
}

/**
 * The shopping lists editor saved: additions, renames, archiving and deletions
 * arrive as one list. A list missing from it was deleted, with its entries;
 * items that went on it by default are announced separately, as item updates.
 */
export interface ShoppingListsUpsertedPayload {
  householdId: string;
  /** Every list, archived ones included, in display order. Replaces the client's lists. */
  lists: ShoppingList[];
}

/** Entries added to lists, or changed: the quantity, or ticked off. */
export interface ShoppingListEntriesUpsertedPayload extends ShoppingListEntriesChange {
  householdId: string;
}

/** Entries taken off their lists: removed, put away, or their item deleted. */
export interface ShoppingListEntriesDeletedPayload {
  householdId: string;
  ids: string[];
}

/**
 * A list bound to an online store, or unbound. Not part of `ShoppingList`, which
 * the offline mirror holds: ordering needs the server anyway, so the binding is
 * read over REST (`GET .../stores`) and kept up to date by this event.
 */
export interface ShoppingListStorePayload extends ShoppingListStore {
  householdId: string;
}

/**
 * Where a pull left off. Documents are ordered by when they last changed, with
 * the id breaking ties, so this pair names one document exactly and a client
 * asking again from it misses nothing and repeats at most that one.
 */
export interface SyncCheckpoint {
  updatedAt: string;
  id: string;
}

/**
 * A document as the offline mirror holds it: the shape the API already returns,
 * plus whether the row is gone. A deleted row is still sent — that is how a
 * client that was away learns to drop it — so `_deleted` is what it reads,
 * never the absence of a document.
 */
export type SyncDocument<T> = T & { _deleted: boolean };

/**
 * One local change on its way to the server: the document as the client last
 * had it from the server (absent for one it created), and as it is now.
 */
export interface SyncPushRow<T> {
  assumedMasterState?: SyncDocument<T>;
  newDocumentState: SyncDocument<T>;
}

/** A change the server would not take, and why, in the server's words. */
export interface SyncRefusal {
  id: string;
  message: string;
}

/** What a push answers. */
export interface SyncPushResult<T> {
  /**
   * The server's version of every document whose change was not applied as
   * sent: because the client's base was stale, or because it was refused.
   */
  conflicts: SyncDocument<T>[];
  /** The refused ones among them, so the client can say why instead of retrying. */
  refused: SyncRefusal[];
}

/** One pull: documents in checkpoint order, and where to continue. */
export interface SyncPullPayload<T> {
  documents: SyncDocument<T>[];
  /** `null` only when the household has no documents at all in this collection. */
  checkpoint: SyncCheckpoint | null;
}

/** A row an import left out, while it took the rest of the file. */
export interface ImportSkippedRow {
  /** The sheet the row is on: a backup has several. */
  sheet: string;
  /** Numbered as a spreadsheet numbers it, the header being row 1. */
  row: number;
  /** What the row names, when it names anything. */
  name: string | null;
  reason: ImportSkipReason;
}

/**
 * What an import did. Nothing is ever replaced: the file's storage spaces,
 * items and units join what the household has.
 *
 * The item counts are of the household's items, each counted once, in one of
 * the four. Rows of one file can land in one item — the same name in the same
 * storage space — which is then counted as what happened to it first: two
 * rows making one new item are one created item.
 */
export interface ImportSummary {
  source: ImportSource;
  /** Items the household did not have. */
  createdItems: number;
  /** Items it had — the same one, or one of that name in that storage space — which took units from the file. */
  updatedItems: number;
  /** Items of a backup of this household that had been deleted since, back on their shelf. */
  restoredItems: number;
  /** Items it had with nothing to add: every unit the file lists is there, or there is no room for more. */
  unchangedItems: number;
  /** Units written, across all of them. */
  addedUnits: number;
  /** Storage spaces the import created, as named, in the order it created them. */
  createdLocations: string[];
  /** Items that reached `MAX_ITEM_QUANTITY`, by name, with how many of the file's units did not fit. */
  capped: Array<{ name: string; units: number }>;
  skipped: ImportSkippedRow[];
}

/*
 * The text assistant. It reads what someone wrote — "в холодильнике молоко, два
 * пакета до пятницы" — and proposes changes, which apply only once the user has
 * seen them in a preview and kept them. Every action names what it acts on by
 * id, and `quote` is the part of the text it came from, for the preview.
 */

/** Units alike, as an action adds them: three sealed packs, or one opened and half used. */
export interface AssistantUnitGroup {
  /** How many units are in this state. */
  count: number;
  /** The printed date, `YYYY-MM-DD`. */
  expiresAt: string | null;
  /** `null` with a fill under full takes the day the change is applied: a used unit was opened. */
  openedAt: string | null;
  periodAfterOpeningDays: number | null;
  /** `MIN_FILL_PERCENT` to `FULL_FILL_PERCENT`. */
  fillPercent: number;
}

interface AssistantActionBase {
  /** The words of the text the action comes from. */
  quote: string;
}

/**
 * A new item, or more units of the active item of that name in that storage
 * space if the household has one, as an import adds them.
 */
export interface AssistantAddItemAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.AddItem;
  locationId: string;
  name: string;
  /** A category code; one the server does not have becomes the default category. */
  category: string;
  /** A count unit's code; any other becomes `pcs`. */
  unit: string;
  sizeValue: number | null;
  sizeUnit: string | null;
  units: AssistantUnitGroup[];
}

export interface AssistantAddUnitsAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.AddUnits;
  itemId: string;
  units: AssistantUnitGroup[];
}

/** How many there are now, as stepping the quantity sets it. */
export interface AssistantSetQuantityAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.SetQuantity;
  itemId: string;
  quantity: number;
}

/**
 * `count` units used up or thrown out, those to go first; `null`, or as many as
 * it has, the whole item.
 */
export interface AssistantUseUpAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.UseUp;
  itemId: string;
  count: number | null;
}

export interface AssistantDiscardAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.Discard;
  itemId: string;
  count: number | null;
}

/** One unit's state. A `null` field is left as it is. */
export interface AssistantUpdateUnitAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.UpdateUnit;
  itemId: string;
  subItemId: string;
  expiresAt: string | null;
  openedAt: string | null;
  fillPercent: number | null;
}

export interface AssistantMoveItemAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.MoveItem;
  itemId: string;
  locationId: string;
}

/** A thing to buy that the household has never had: made as an item that ran out. */
export interface AssistantNewListItem {
  name: string;
  category: string;
  unit: string;
  /** Where it goes once bought. */
  locationId: string;
  /** What it is, when the caller knows (a recipe's missing ingredient). */
  ingredientId?: string;
}

/** Exactly one of `itemId` and `newItem`. */
export interface AssistantAddToListAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.AddToList;
  listId: string;
  itemId: string | null;
  newItem: AssistantNewListItem | null;
  quantity: number;
}

export interface AssistantCheckEntryAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.CheckEntry;
  entryId: string;
  checked: boolean;
}

/** As the Bought button does: the item restocked by the entry's quantity, the entry off its list. */
export interface AssistantBuyEntryAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.BuyEntry;
  entryId: string;
}

export interface AssistantRemoveEntryAction extends AssistantActionBase {
  type: typeof ASSISTANT_ACTION.RemoveEntry;
  entryId: string;
}

export type AssistantAction =
  | AssistantAddItemAction
  | AssistantAddUnitsAction
  | AssistantSetQuantityAction
  | AssistantUseUpAction
  | AssistantDiscardAction
  | AssistantUpdateUnitAction
  | AssistantMoveItemAction
  | AssistantAddToListAction
  | AssistantCheckEntryAction
  | AssistantBuyEntryAction
  | AssistantRemoveEntryAction;

/** Part of the text the assistant could not turn into a change. */
export interface AssistantUnresolved {
  quote: string;
  /**
   * Why, in the user's language, as the model put it; `null` when the server
   * turned a proposal down — one naming something the household does not have,
   * say — and the client says so in its own words.
   */
  reason: string | null;
}

/** What `POST .../assistant/interpret` answers: proposals only, nothing written. */
export interface AssistantInterpretation {
  actions: AssistantAction[];
  unresolved: AssistantUnresolved[];
}

/** `GET /assistant`: whether this server has the assistant, so clients can hide it when not. */
export interface AssistantStatus {
  enabled: boolean;
}

/** What `POST .../assistant/apply` answers once every action kept has been applied. */
export interface AssistantApplyResult {
  applied: number;
}

/*
 * Connecting an assistant elsewhere — claude.ai, ChatGPT — over MCP. It asks
 * through OAuth; the user allows or denies it on the consent page, and can
 * disconnect it later from their profile.
 */

/** A pending authorization request, as the consent page shows it. */
export interface OAuthConsentRequest {
  id: string;
  /** The name the client registered itself with, or its redirect's host when it gave none. */
  clientName: string;
  /** Where the answer goes, so the user can tell a client that only borrows a known name. */
  redirectHost: string;
  scopes: string[];
  expiresAt: string;
}

/** Where to send the browser after the user answered: the client's redirect URI, with the code or the error. */
export interface OAuthRedirect {
  redirectTo: string;
}

/** `GET /me/connections`: where to connect an assistant, and the ones connected. */
export interface OAuthConnections {
  /** The MCP endpoint's address, to paste into claude.ai's or ChatGPT's connector settings. */
  mcpUrl: string;
  connections: OAuthConnection[];
}

/** An assistant the user connected, as their profile lists it. */
export interface OAuthConnection {
  id: string;
  clientName: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/*
 * Push notifications: a browser registers itself as one of the caller's
 * devices, with the topics it wants, and the server sends to it while the app
 * is closed.
 */

/** `GET /push`: the key a browser subscribes with, or `null` while this server has push turned off. */
export interface PushStatus {
  publicKey: string | null;
}

/** A browser the caller registered for notifications. */
export interface PushDevice {
  id: string;
  /** The push service's URL for this browser: how a client recognises its own row. */
  endpoint: string;
  topics: PushTopic[];
  createdAt: string;
}

/**
 * What a notification carries to the service worker, already in its
 * recipient's language: a worker has no catalog to word it with.
 */
export interface PushPayload {
  title: string;
  body: string;
  /** A route of the app, such as `SHOPPING_ROUTE`, opened when the notification is tapped. */
  path: string;
  /** Notifications with the same tag replace one another rather than stacking up. */
  tag?: string;
}

/** What `POST /push/test` answers: how many of this session's devices the push service took it for. */
export interface PushTestResult {
  sent: number;
}

/**
 * Something a recipe calls for — milk, whole milk, cheddar — from the Open Food
 * Facts ingredients taxonomy, named in the reader's language where the taxonomy
 * has it, else in English.
 */
export interface Ingredient {
  /** The taxonomy's id: `en:whole-milk`. Stable, and what items store. */
  id: string;
  name: string;
  /**
   * The `Category.code` its items most likely belong in — cheese is `dairy` —
   * or `null` where the taxonomy does not say. The item form fills it in.
   */
  category: string | null;
}

/** What `POST .../items/ingredients` did: items tagged with the ingredient their name says. */
export interface ItemIngredientsResult {
  /** Active food and drink items that took an ingredient. */
  tagged: number;
  /** Those still without one: their names matched nothing well enough. */
  untagged: number;
}

/** An ingredient a search found. */
export interface IngredientMatch extends Ingredient {
  /**
   * The name the search matched, when it is not `name`: a synonym, or a name in
   * another language. "scallions" explains why "spring onion" came up.
   */
  matchedName: string | null;
}

/**
 * An amount as a recipe wrote it. `text` is how to show it — `1/2`, `2-3`,
 * `a pinch` — and `value` the number in it, for scaling and matching: the
 * start of a range, `null` for words.
 */
export interface RecipeQuantity {
  text: string;
  value: number | null;
  unit: string | null;
}

export interface RecipeIngredient {
  /** As the ingredient list shows it: `пшеничная мука`. */
  name: string;
  /**
   * How a step's sentence says it, where that differs from `name`: `муку` in
   * "всыпьте муку" (Cooklang's `@пшеничная мука|муку{}`). `null` or absent:
   * the name itself.
   */
  alias?: string | null;
  quantity: RecipeQuantity | null;
  /** What follows it in parentheses: `(softened)`. */
  note: string | null;
  /**
   * Whether it belongs in the ingredient list. A later mention of one already
   * listed (`@&butter{}`) is not.
   */
  listed: boolean;
  /**
   * The `Ingredient` the server took the name for, matched against the
   * ingredients' names in the text's language when the recipe was saved or
   * relinked: `en:potato` for `картофеля`. `null` where nothing matched well
   * enough; absent from documents saved before recipes were linked.
   */
  ingredientId?: string | null;
}

export interface RecipeCookware {
  name: string;
  quantity: RecipeQuantity | null;
  note: string | null;
  listed: boolean;
}

export interface RecipeTimer {
  name: string | null;
  quantity: RecipeQuantity | null;
}

/** A piece of a step: text, or a reference into the document's lists by index. */
export type RecipeStepItem =
  | { type: 'text'; value: string }
  | { type: 'ingredient'; index: number }
  | { type: 'cookware'; index: number }
  | { type: 'timer'; index: number };

/** A section holds steps — numbered from 1 within it — and notes (`> …` lines) between them. */
export type RecipeSectionContent =
  | { type: 'step'; number: number; items: RecipeStepItem[] }
  | { type: 'note'; text: string };

export interface RecipeSection {
  /** `= Name`; `null` for the steps before any. */
  name: string | null;
  content: RecipeSectionContent[];
}

/**
 * A recipe as the server parsed it from its Cooklang text. Kept beside the
 * text so clients never parse, and so ingredients can be searched.
 */
export interface RecipeDocument {
  version: number;
  title: string;
  description: string | null;
  /** As written: `4`, `4-6`, `2 loaves`. */
  servings: string | null;
  /** As written: `45 min`, `1h 30m`. */
  time: string | null;
  tags: string[];
  ingredients: RecipeIngredient[];
  cookware: RecipeCookware[];
  timers: RecipeTimer[];
  sections: RecipeSection[];
}

/**
 * A recipe a household sees. One with a `householdId` is the household's own,
 * imported by a member; one without is a recommendation, the same for everyone.
 *
 * It arrives in the caller's language where a translation exists — the exact
 * tag, then its language — and otherwise as written (`originalLocale`).
 */
export interface RecipeSummary {
  id: string;
  /** `null`: a recommendation. */
  householdId: string | null;
  title: string;
  /** The language of the text served. */
  locale: string;
  /** The language it was written in. */
  originalLocale: string;
  imageUrl: string | null;
  sourceUrl: string | null;
  servings: string | null;
  time: string | null;
  /** How many ingredients the list shows. */
  ingredientCount: number;
  /**
   * How many of those the household has: an active item in stock tagged with
   * the ingredient or with one under it in the taxonomy (cheddar for cheese),
   * one it always has, or one more general (`Recipe.similar`). Ingredients the
   * server could not match count as missing.
   */
  inStockCount: number;
  /** In the household's favourites: its own recipes always are, a recommendation once saved. */
  favourite: boolean;
  createdAt: string;
}

export interface Recipe extends RecipeSummary {
  document: RecipeDocument;
  /** Whether the household has each of `document.ingredients`, by index, as `inStockCount` counts. */
  inStock: boolean[];
  /**
   * Whether each ingredient is one the household always has (`staples`), by
   * index: at home whatever its items say.
   */
  staple: boolean[];
  /**
   * Whether each ingredient is at home only as something more general, by
   * index: "flour" for the wheat flour the recipe asks for. Counted in
   * `inStock` and `inStockCount`, since the household most likely has it.
   */
  similar: boolean[];
  /** The Cooklang text the document was parsed from, in `locale`. */
  source: string;
}

/** A recommendation as the admin API reads and writes it: the original and every translation. */
export interface AdminRecipe {
  id: string;
  locale: string;
  source: string;
  sourceUrl: string | null;
  imageUrl: string | null;
  title: string;
  /** Cooklang text by BCP 47 tag, as `pickTranslation` looks it up. */
  translations: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

/**
 * One unit "Cooked" changed, before and after: what undoing it puts back, if
 * the unit is still as "Cooked" left it.
 */
export interface RecipeCookChange {
  itemId: string;
  subItemId: string;
  before: RecipeCookUnitState;
  after: RecipeCookUnitState;
}

export interface RecipeCookUnitState {
  status: ItemStatus;
  fillPercent: number;
  /** `YYYY-MM-DD`. */
  openedAt: string | null;
}

/** One unit as the preview proposes to change it. `fillAfter` 0: used up. */
export interface CookUnitChange {
  subItemId: string;
  fillBefore: number;
  fillAfter: number;
}

/** One of a recipe's ingredients in the "Cooked" preview. */
export interface CookPlanLine {
  /** Into the served text's `document.ingredients`. */
  index: number;
  /** The ingredient's name in the served text. */
  name: string;
  /** The recipe's amount, scaled to the servings asked for. */
  quantity: RecipeQuantity | null;
  /** The item it comes from; `null` when nothing is taken. */
  itemId: string | null;
  itemName: string | null;
  /** The units to change, those to go first first. Empty when nothing is taken. */
  changes: CookUnitChange[];
  /** Why nothing is taken, or why the proposal is only a guess (`no-size`). */
  skip: CookSkipReason | null;
  /** Ticked in the preview: changes worked out from the recipe's amount. A guess is not. */
  selected: boolean;
  /** The household has less than the recipe asks for: everything it has goes. */
  short: boolean;
}

/** What "Cooked" would take off the shelves (`POST .../cook/preview`). Writes nothing. */
export interface CookPreview {
  recipeId: string;
  /** The servings the recipe gives, parsed from `document.servings`; `null` if it gives none. */
  servings: number | null;
  /** The servings the lines are worked out for. */
  forServings: number | null;
  lines: CookPlanLine[];
}

/** What `POST .../cook` did. */
export interface CookResult {
  /** The cook's id, the client's key: what undo names. */
  id: string;
  /** Units changed. */
  units: number;
}

/** What undoing a cook did: units put back, and units changed since, which stay. */
export interface CookUndoResult {
  restored: number;
  skipped: number;
}

/** An item a household may mean by an ingredient a recipe lists as missing. */
export interface IngredientItemSuggestion {
  itemId: string;
  name: string;
  /**
   * The ingredient to tag it with: the item's own, more precise one when its
   * name says it is under the recipe's (gouda for cheese), else the recipe's.
   */
  ingredientId: string;
}

/** What `POST .../cooking/shopping` did. */
export interface RecipeShoppingResult {
  listId: string;
  listName: string;
  /** Things put on the list; those on it already are not counted. */
  added: number;
}

/**
 * What syncing the starter catalogue did (`POST /admin/recipes/catalogue`, and
 * every boot): its recipes written as recommendations, by slug.
 */
export interface RecipeCatalogueSummary {
  created: number;
  updated: number;
  unchanged: number;
}

/** What `POST /admin/recipes/relink` did: every recipe's ingredients matched again. */
export interface RecipeRelinkSummary {
  /** Texts relinked: originals and translations. */
  texts: number;
  /** Listed ingredients across them, and how many of those matched an ingredient. */
  ingredients: number;
  linked: number;
}

/**
 * The household's recipes changed: one imported or deleted, a recommendation
 * saved or let go. Recipes are served in each caller's language, so the event
 * carries none: clients showing them fetch the list again.
 */
export interface RecipesChangedPayload {
  householdId: string;
}
/*
 * Ordering a shopping list from an online store. A list is bound to a store's
 * provider; the order form maps each entry still to buy to one of the store's
 * products, and the server sends the order the provider's way.
 */

/** A store this server can order from. */
export interface StoreProviderInfo {
  /** One of `STORE_PROVIDERS`, spelled as a string: a client may meet a code it does not know yet. */
  code: string;
  /** The store's own name, a brand: shown as it is. */
  name: string;
  /** ISO 4217: what every price of this store is in. */
  currency: string;
  /** The store's site, for the user to check an order there. */
  homepage: string | null;
  /**
   * Orders go into the user's own account at the store, which they link first
   * by signing in there (`StoreAccount`). The order then waits in their cart
   * there for them to finish it (`STORE_ORDER_STATUS.InCart`).
   */
  requiresAccount: boolean;
}

/** An account at a store the caller linked, by signing in there through this server. */
export interface StoreAccount {
  provider: string;
  /** How the user knows it: the phone, mostly hidden (`+380 •• ••• 45 67`). */
  label: string;
  linkedAt: string;
}

/** Which store a list is ordered from; `null` while it has none. */
export interface ShoppingListStore {
  listId: string;
  provider: string | null;
}

/** `GET .../stores`: what this server can order from, and the lists bound to a store. */
export interface StoreOverview {
  providers: StoreProviderInfo[];
  /** Only the lists that have a store. A provider the server no longer offers is still named here. */
  lists: ShoppingListStore[];
  /** The caller's own linked accounts, at the stores that need one. */
  accounts: StoreAccount[];
}

/** One product of a store's catalog, as the store describes it. */
export interface StoreProduct {
  /** The store's own id: opaque, and only meaningful to its provider. */
  id: string;
  /** In the user's language where the store has it. */
  name: string;
  brand: string | null;
  /** What one package holds, as the store words it: `900 ml`, `10 pcs`. */
  packageSize: string | null;
  /**
   * Per package, in minor units of `currency` (kopiykas, cents): never a float.
   * 0 where the store shows none, as for a product it does not sell now, which
   * is never `available`.
   */
  price: number;
  currency: string;
  imageUrl: string | null;
  /** The product's page on the store's site. */
  url: string | null;
  /** In stock and sold: an order naming one that is not is refused. */
  available: boolean;
}

/** One entry still to buy, as the order form starts it. */
export interface StoreOrderDraftLine {
  entryId: string;
  itemId: string;
  /** The item's name, as the household wrote it: what the store was searched for. */
  itemName: string;
  /** How many the list says to buy, in the item's own unit: the starting number of packages. */
  quantity: number;
  /** The suggested product, or `null` when the store had nothing to suggest. */
  product: StoreProduct | null;
  matchedBy: StoreMatch | null;
  /** Other hits for the item's name, so the user can pick another without searching. */
  alternatives: StoreProduct[];
}

/**
 * A store's minimum order, and what the user's own cart there counts towards
 * it already: an order the store keeps in that cart (ATB) is finished there
 * only once the whole cart reaches the minimum. Minor units.
 */
export interface StoreMinimumOrder {
  amount: number;
  inStoreCart: number;
}

/** `GET .../shopping-lists/:listId/order-draft`: the list's entries still to buy, each matched to a product. */
export interface StoreOrderDraft {
  provider: StoreProviderInfo;
  lines: StoreOrderDraftLine[];
  /** The store's minimum order where it has one; `null` where it has none, or did not say. */
  minimumOrder: StoreMinimumOrder | null;
}

/** One product of an order, as the store priced it when the order was sent. */
export interface StoreOrderLine {
  entryId: string;
  itemId: string;
  productId: string;
  name: string;
  packageSize: string | null;
  quantity: number;
  /** Per package, in minor units. */
  price: number;
}

/** An order sent to a store from a shopping list. */
export interface StoreOrder {
  /** Made by the client, so sending the same order again returns it instead of ordering twice. */
  id: string;
  householdId: string;
  listId: string;
  provider: string;
  status: StoreOrderStatus;
  /** The store's number for it, once placed. */
  externalId: string | null;
  /** Where the store shows it, if it does. */
  externalUrl: string | null;
  lines: StoreOrderLine[];
  /** In minor units of `currency`: the lines' prices times their quantities. */
  total: number;
  currency: string;
  /** Why it failed, in the store's or the server's words. */
  failure: string | null;
  /** Who sent it; `null` once their account is gone. */
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}
