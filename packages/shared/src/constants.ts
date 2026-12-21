/**
 * Values the backend and the frontend must agree on.
 *
 * Anything duplicated between the two apps belongs here: once a literal exists in
 * both `apps/backend` and `apps/frontend` it will eventually drift. The value sets
 * the database CHECK constraints are generated from live here too, so that
 * `@pantry-pal/db` and both apps read one list.
 */

/** Mounted by the backend via `setGlobalPrefix`, used by the frontend to build URLs. */
export const API_PREFIX = 'api';
export const API_VERSION = 'v1';
export const API_BASE_PATH = `/${API_PREFIX}/${API_VERSION}`;

/** Fallback ports. Real values come from each app's `.env` — see `.env.example`. */
export const DEFAULT_BACKEND_PORT = 3001;
export const DEFAULT_FRONTEND_PORT = 3000;

/** Socket.IO namespace and mount path. */
export const PANTRY_WS_NAMESPACE = '/pantry';
export const SOCKET_IO_PATH = '/socket.io';

/**
 * The Socket.IO handshake `auth` key that carries the access token. Browsers
 * cannot set headers on a WebSocket, so the token cannot travel as
 * `Authorization: Bearer` there.
 */
export const ACCESS_TOKEN_HANDSHAKE_KEY = 'token';

/** Admin routes authenticate with this header rather than a user identity. */
export const ADMIN_API_KEY_HEADER = 'x-admin-api-key';

/**
 * Server -> client events.
 *
 * Every payload carries a `householdId` (directly or on the entity), so a client
 * following several households can route each event without extra lookups.
 */
export const PANTRY_EVENT = {
  Snapshot: 'pantry:snapshot',
  ItemCreated: 'pantry:item-created',
  ItemUpdated: 'pantry:item-updated',
  ItemDeleted: 'pantry:item-deleted',
  LocationCreated: 'pantry:location-created',
  LocationUpdated: 'pantry:location-updated',
  LocationDeleted: 'pantry:location-deleted',
  LocationsReordered: 'pantry:locations-reordered',
  LocationsUpserted: 'pantry:locations-upserted',
  HouseholdUpdated: 'pantry:household-updated',
  HouseholdDeleted: 'pantry:household-deleted',
  MemberAdded: 'pantry:member-added',
  MemberUpdated: 'pantry:member-updated',
  MemberRemoved: 'pantry:member-removed',
  ShoppingListCreated: 'pantry:shopping-list-created',
  ShoppingListUpdated: 'pantry:shopping-list-updated',
  ShoppingListDeleted: 'pantry:shopping-list-deleted',
  ShoppingListsUpserted: 'pantry:shopping-lists-upserted',
  ShoppingListEntriesUpserted: 'pantry:shopping-list-entries-upserted',
  ShoppingListEntriesDeleted: 'pantry:shopping-list-entries-deleted',
  RecipesChanged: 'pantry:recipes-changed',
  ShoppingListStoreChanged: 'pantry:shopping-list-store-changed',
} as const;
export type PantryEventName = (typeof PANTRY_EVENT)[keyof typeof PANTRY_EVENT];

/** Client -> server commands. Each names the household it acts on. */
export const PANTRY_COMMAND = {
  Sync: 'pantry:sync',
  CreateItem: 'pantry:create-item',
  DeleteItem: 'pantry:delete-item',
} as const;
export type PantryCommandName = (typeof PANTRY_COMMAND)[keyof typeof PANTRY_COMMAND];

/**
 * Categories themselves are rows in the `categories` table (served by
 * `GET /categories`), so adding one is an INSERT through the admin API.
 *
 * This is the one fixed code: the catch-all a new item starts in. It cannot be
 * deleted.
 */
export const DEFAULT_CATEGORY = 'other';

/**
 * Units themselves are rows in the `units` table (served by `GET /units`), so
 * adding one is an INSERT. Only their classification is fixed here.
 *
 * Conversions never bridge two kinds: `oz` is mass, `fl oz` is volume.
 */
export const UNIT_KINDS = ['mass', 'volume', 'count'] as const;
export const UNIT_SYSTEMS = ['metric', 'imperial', 'both'] as const;

/**
 * The kind of every unit an item is counted in — `pcs`, `bottle`, `can` — as
 * opposed to its size, which may be of any kind: `2 cans × 400 g`. Loose goods
 * are counted too, in what holds them: `1 bag × 2 kg` of rice.
 *
 * The database enforces it: `items.unit` references a unit's code and kind
 * together, with the kind pinned to this value.
 */
export const QUANTITY_UNIT_KIND = 'count' satisfies (typeof UNIT_KINDS)[number];

/**
 * Plain pieces: the unit a new item starts in, and the one count unit with no
 * noun of its own, so `2 × 400 g` needs no `pcs`. It can be neither deleted nor
 * reclassified.
 */
export const COUNT_UNIT = 'pcs';

/** Which units the create/edit picker offers. A display preference, nothing more. */
export const UNIT_SYSTEM_PREFERENCES = ['metric', 'imperial'] as const;

/**
 * The languages the frontend is translated into, as BCP 47 tags: what a user's
 * `locale` may be set to. Each tag has its own message catalog and formats
 * numbers and dates. Order matters: a tag without a catalog falls back to the
 * first of its language, so `fr-FR` before `fr-CA` gives `fr-BE` France's French.
 */
export const SUPPORTED_LOCALES = [
  'en-GB',
  'uk-UA',
  'ru-RU',
  'de-DE',
  'fr-FR',
  'fr-CA',
  'es-ES',
] as const;
/** A new user's language, and the one shown until the account's is known. */
export const DEFAULT_LOCALE = 'en-GB' satisfies (typeof SUPPORTED_LOCALES)[number];

export const HOUSEHOLD_ROLE = {
  Owner: 'owner',
  Member: 'member',
} as const;
export const HOUSEHOLD_ROLES = Object.values(HOUSEHOLD_ROLE);

export const ITEM_STATUS = {
  Active: 'active',
  Consumed: 'consumed',
  Discarded: 'discarded',
} as const;
export const ITEM_STATUSES = Object.values(ITEM_STATUS);

export const ITEM_EVENT_TYPE = {
  Added: 'added',
  Updated: 'updated',
  Opened: 'opened',
  Consumed: 'consumed',
  Discarded: 'discarded',
  Restored: 'restored',
  /** A correction, not waste: kept apart from `discarded` so waste reports stay honest. */
  Deleted: 'deleted',
} as const;
export const ITEM_EVENT_TYPES = Object.values(ITEM_EVENT_TYPE);

/**
 * The English name of every household's fallback location: the one that can be
 * neither renamed nor deleted, and where a deleted location's items go when
 * nobody says otherwise. A household gets it on creation, among the default
 * storage spaces (`default_locations` in `@pantry-pal/db`), named in its
 * creator's language.
 */
export const FALLBACK_LOCATION_NAME = 'Other';

/** An item within this many days of its expiry date counts as "expiring soon". */
export const EXPIRY_WARNING_DAYS = 3;

export const MAX_ITEM_NAME_LENGTH = 80;
/**
 * Quantities are whole numbers — how many — so this bounds an integer. Every
 * unit is a row of its own (`sub_items`), so the bound is also how many rows one
 * item can hold. A larger count is a size: `1 box × 200 pcs`.
 */
export const MAX_ITEM_QUANTITY = 100;
/**
 * The largest size, what is inside one: `250` g, `1.5` l. It has a bound of its
 * own because `MAX_ITEM_QUANTITY` counts rows and so stays small; this is the
 * 10,000 that sizes were held to before that dropped to 100.
 */
export const MAX_SIZE_VALUE = 10_000;
/**
 * A size is `numeric(10, 3)` (`1.5` kg): anything finer would be silently
 * rounded by Postgres. Quantities are integers and have no decimals.
 */
export const SIZE_DECIMAL_PLACES = 3;
export const MAX_ITEM_NOTES_LENGTH = 2000;
export const MAX_PERIOD_AFTER_OPENING_DAYS = 3650;

/**
 * How full one unit of an item is, in percent (`SubItem.fillPercent`). A unit
 * starts full; an empty one is used up rather than kept at 0, so the least is
 * 1; and one below full has been opened. `@pantry-pal/db` builds its CHECK
 * constraints from these two.
 */
export const FULL_FILL_PERCENT = 100;
export const MIN_FILL_PERCENT = 1;

export const MAX_HOUSEHOLD_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_DISPLAY_NAME_LENGTH = 80;
/** IANA zone names run to about 30 characters (`America/Argentina/ComodRivadavia`). */
export const MAX_TIME_ZONE_LENGTH = 64;
/** The earliest date of birth accepted, `YYYY-MM-DD`: anything older is a typo. */
export const MIN_BIRTH_DATE = '1900-01-01';
/** The maximum only turns away absurd input: long passphrases are welcome. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export const MAX_LOCATION_NAME_LENGTH = 40;
export const MAX_LOCATION_ICON_LENGTH = 32;
export const MAX_LOCATIONS_PER_HOUSEHOLD = 50;
export const MAX_DEFAULT_LOCATION_CODE_LENGTH = 32;

export const MAX_SHOPPING_LIST_NAME_LENGTH = 40;
export const MAX_SHOPPING_LISTS_PER_HOUSEHOLD = 20;
/**
 * How many items one request may put on a list, or entries it may put away:
 * more than a selection of cards holds, so the limit only turns away abuse.
 */
export const MAX_SHOPPING_LIST_BATCH = 200;
/**
 * How many of an item go on a list when nothing says otherwise: picked for a
 * list, or put on its default list for running out. The offline mirror adds
 * entries itself, so both apps need the same number.
 */
export const DEFAULT_SHOPPING_ENTRY_QUANTITY = 1;

/**
 * The English name of the shopping list every household starts with. It is
 * created with the household, named in its creator's language
 * (`defaultShoppingListName`), and is an ordinary list from then on: it can be
 * renamed, archived or deleted like any other.
 */
export const DEFAULT_SHOPPING_LIST_NAME = 'My shopping list';

/**
 * That name by BCP 47 tag, looked up as `pickTranslation` does: the exact tag,
 * then its language. A regional key exists only where the wording differs.
 * Migration `0006_shopping_lists` copied these for existing households, so a
 * change here reaches new households only.
 */
export const DEFAULT_SHOPPING_LIST_TRANSLATIONS: Readonly<Record<string, string>> = {
  uk: 'Мій список покупок',
  ru: 'Мой список покупок',
  de: 'Meine Einkaufsliste',
  fr: 'Ma liste de courses',
  'fr-CA': 'Ma liste d’épicerie',
  es: 'Mi lista de la compra',
};

/**
 * A recipe is Cooklang text (https://cooklang.org): the original as written,
 * and a translation per language. These bound what one may hold.
 */
export const MAX_RECIPE_TITLE_LENGTH = 200;
export const MAX_RECIPE_SOURCE_LENGTH = 50_000;
export const MAX_RECIPE_URL_LENGTH = 2048;
/** How many recipes one household may import: enough for a cookbook, not a crawl. */
export const MAX_RECIPES_PER_HOUSEHOLD = 1000;
/**
 * The shape of `Recipe.document`, the JSON the server parses from Cooklang.
 * Raised whenever that shape changes; `POST /admin/recipes/relink` parses
 * every stored text again from its `source`. Version 2 added `ingredientId`,
 * version 3 an ingredient's `alias`.
 */
export const RECIPE_DOCUMENT_VERSION = 3;

/** How many ingredients one "Buy what is missing" may put on a list at once. */
export const MAX_RECIPE_SHOPPING_ITEMS = 50;
/** How many items "I have this at home" suggests for one ingredient. */
export const RECIPE_CANDIDATE_LIMIT = 5;
/** The most servings "Cooked" scales a recipe to. */
export const MAX_COOK_SERVINGS = 100;
/** How many ingredients, and units in all, one "Cooked" may change. */
export const MAX_COOK_LINES = 100;
export const MAX_COOK_UNIT_CHANGES = 500;

/**
 * Why "Cooked" takes nothing off the shelves for one of a recipe's
 * ingredients, as the preview says it.
 */
export const COOK_SKIP_REASON = {
  /** The household always has it (a staple), and no item stands for it. */
  Staple: 'staple',
  /** Nothing at home is that ingredient. */
  NotAtHome: 'not-at-home',
  /** The recipe's name for it matched no ingredient. */
  Unknown: 'unknown',
  /** "To taste", a pinch, a clove: an amount nothing can be measured against. */
  NoAmount: 'no-amount',
  /** The item says no size, so a mass or volume cannot be measured against it. */
  NoSize: 'no-size',
  /** The recipe gives a volume where the item holds a mass, or the other way round. */
  OtherMeasure: 'other-measure',
  /** Less than one percent of a unit: nothing would change. */
  Negligible: 'negligible',
} as const;
export type CookSkipReason = (typeof COOK_SKIP_REASON)[keyof typeof COOK_SKIP_REASON];

/** Why "Cooked" or its undo was refused: the `code` of the 409. */
export const COOK_ERROR = {
  /** This confirmation was applied already: a repeated tap, or a retry. */
  AlreadyApplied: 'already-applied',
  /** The shelves changed since the preview: preview again. */
  Stale: 'stale',
  /** Undone already. */
  AlreadyUndone: 'already-undone',
} as const;
export type CookErrorCode = (typeof COOK_ERROR)[keyof typeof COOK_ERROR];

/** Why a page could not be imported as a recipe: the `code` of the 4xx answer. */
export const RECIPE_IMPORT_ERROR = {
  /** Not an address the server will fetch: a private network, a port other than the web's. */
  BlockedUrl: 'blocked-url',
  /** The page did not load: unreachable, too slow, or an error status. */
  Unreachable: 'unreachable',
  /** It loaded, but is not a web page, or is far larger than one. */
  NotAPage: 'not-a-page',
  /** A page without a recipe its site marked up (schema.org `Recipe`). */
  NoRecipe: 'no-recipe',
  /** The household has `MAX_RECIPES_PER_HOUSEHOLD` already. */
  TooMany: 'too-many',
} as const;
export type RecipeImportErrorCode = (typeof RECIPE_IMPORT_ERROR)[keyof typeof RECIPE_IMPORT_ERROR];

/**
 * What the offline mirror replicates, spelled as it appears in a sync URL.
 *
 * Reference data (units, categories) is left out: it is the same for every
 * household and changes about never, so the frontend keeps reading it over REST.
 */
export const SYNC_COLLECTION = {
  Items: 'items',
  Locations: 'locations',
  ShoppingLists: 'shopping-lists',
  ShoppingListEntries: 'shopping-list-entries',
} as const;
export type SyncCollection = (typeof SYNC_COLLECTION)[keyof typeof SYNC_COLLECTION];
export const SYNC_COLLECTIONS = Object.values(SYNC_COLLECTION);

/**
 * How many documents one pull answers with. A client asks again from the
 * checkpoint it gets back until a pull returns fewer than it asked for.
 */
export const DEFAULT_SYNC_PULL_LIMIT = 200;
export const MAX_SYNC_PULL_LIMIT = 500;

/**
 * What the mirror writes to: the everyday actions — stepping, using up, adding
 * an item, ticking, adding to a list — touch nothing else. Storage spaces and
 * lists are only read; their editors stay online.
 */
export const SYNC_PUSH_COLLECTIONS = [
  SYNC_COLLECTION.Items,
  SYNC_COLLECTION.ShoppingListEntries,
] as const;
export type SyncPushCollection = (typeof SYNC_PUSH_COLLECTIONS)[number];

/** How many changed documents one push carries at most. */
export const MAX_SYNC_PUSH_BATCH = 50;

/**
 * Where an import's file comes from, spelled as in its URL:
 * `POST /households/:householdId/import/kitchen-pal`. `pantry-pal` is a backup
 * this app exported.
 */
export const IMPORT_SOURCE = {
  PantryPal: 'pantry-pal',
  KitchenPal: 'kitchen-pal',
} as const;
export type ImportSource = (typeof IMPORT_SOURCE)[keyof typeof IMPORT_SOURCE];
export const IMPORT_SOURCES = Object.values(IMPORT_SOURCE);

/** The multipart field an import's file travels in. */
export const IMPORT_FILE_FIELD = 'file';
/** The largest file an import takes: a backup of several hundred items is well under it. */
export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;
/** The most rows one sheet of an import may hold, so the import stays one modest transaction. */
export const MAX_IMPORT_ROWS = 2000;

/** Why an import turned a whole file away: the `code` of its 400 or 413. */
export const IMPORT_ERROR = {
  /** Not an .xlsx workbook at all: a CSV, an old .xls, a damaged file. */
  NotAWorkbook: 'not-a-workbook',
  /** A workbook, but not what the chosen source exports. */
  WrongFormat: 'wrong-format',
  /** More rows than `MAX_IMPORT_ROWS` in a sheet. */
  TooManyRows: 'too-many-rows',
  /** Larger than `MAX_IMPORT_FILE_BYTES`, or unpacking to far more than an export would. */
  TooLarge: 'too-large',
} as const;
export type ImportErrorCode = (typeof IMPORT_ERROR)[keyof typeof IMPORT_ERROR];

/** Why an import left a row out, while taking the rest of the file. */
export const IMPORT_SKIP_REASON = {
  NoName: 'no-name',
  NoQuantity: 'no-quantity',
  /** Nothing of it is left: a single piece at 0%. */
  NothingLeft: 'nothing-left',
  /** A unit naming an item the file does not have. */
  UnknownItem: 'unknown-item',
  /** A value that cannot be what its column holds: a date that is not one, a fill of 250%. */
  InvalidValue: 'invalid-value',
} as const;
export type ImportSkipReason = (typeof IMPORT_SKIP_REASON)[keyof typeof IMPORT_SKIP_REASON];

export const MAX_UNIT_CODE_LENGTH = 16;
export const MAX_UNIT_LABEL_LENGTH = 16;

export const MAX_CATEGORY_CODE_LENGTH = 32;
export const MAX_CATEGORY_LABEL_LENGTH = 40;

/**
 * What the text assistant can propose: each action one change the user ticks
 * or leaves out in the preview, applied through the same services as the forms.
 * Spelled as in the wire's `type` field.
 */
export const ASSISTANT_ACTION = {
  /** A new item with its units, or more units of the item of that name in that space. */
  AddItem: 'add-item',
  /** More units of an item the household has. */
  AddUnits: 'add-units',
  /** How many there are now: more adds fresh units, fewer uses up the ones to go first. */
  SetQuantity: 'set-quantity',
  /** Some of an item used up, or all of it. */
  UseUp: 'use-up',
  /** Some of an item thrown out, or all of it. */
  Discard: 'discard',
  /** One unit's dates or how much is left: opened, half used, a new printed date. */
  UpdateUnit: 'update-unit',
  /** An item to another storage space. */
  MoveItem: 'move-item',
  /** An item on a shopping list: one the household has, or a new one. */
  AddToList: 'add-to-list',
  /** An entry ticked off, or back to still to buy. */
  CheckEntry: 'check-entry',
  /** An entry bought: its item restocked and the entry off its list. */
  BuyEntry: 'buy-entry',
  /** An entry off its list. */
  RemoveEntry: 'remove-entry',
} as const;
export type AssistantActionType = (typeof ASSISTANT_ACTION)[keyof typeof ASSISTANT_ACTION];
export const ASSISTANT_ACTIONS = Object.values(ASSISTANT_ACTION);

/** The longest text the assistant reads: a few sentences, or a shelf described item by item. */
export const MAX_ASSISTANT_TEXT_LENGTH = 2000;
/** The most actions one text may turn into; past that, the assistant reports the rest as unresolved. */
export const MAX_ASSISTANT_ACTIONS = 40;
/** How the items the assistant writes are recorded in their history, as an import names its file. */
export const ASSISTANT_SOURCE = 'assistant';

/**
 * Where the MCP endpoint is served, at the backend's origin rather than under
 * `API_BASE_PATH`: an assistant elsewhere (claude.ai, ChatGPT) is given this URL.
 */
export const MCP_PATH = '/mcp';
/** The one OAuth scope a connected assistant is granted: everything a member can do with items and lists. */
export const MCP_SCOPE = 'pantry';
/** The frontend route an OAuth authorization request lands on, for the user to allow or deny it. */
export const OAUTH_CONSENT_ROUTE = '/connect';
/** The query parameter that names the pending request on that route. */
export const OAUTH_REQUEST_PARAM = 'request';

/**
 * The pages a notification opens, spelled as the frontend's router has them.
 * The backend names them in a push, and the service worker resolves them
 * against its scope, so they hold under a project path on GitHub Pages.
 */
export const STORAGE_ROUTE = '/storage';
export const SHOPPING_ROUTE = '/shopping';

/**
 * What a device can be notified about. Each is a switch of its own on each
 * device (`PushDevice.topics`), stored as spelled here.
 */
export const PUSH_TOPIC = {
  /** Units whose last day is today, once a day at `EXPIRY_NOTIFICATION_HOUR`. */
  Expiry: 'expiry',
  /** Another member put things on a shopping list, items that ran out included. */
  ListAdded: 'list-added',
  /** Another member put the shopping away. */
  ListBought: 'list-bought',
  /** Someone joined one of the user's households, or added the user to one. */
  Members: 'members',
} as const;
export type PushTopic = (typeof PUSH_TOPIC)[keyof typeof PUSH_TOPIC];
export const PUSH_TOPICS = Object.values(PUSH_TOPIC);
/** The topics a member's write sets off, as opposed to the clock's `expiry`. */
export const PUSH_ACTIVITY_TOPICS = [
  PUSH_TOPIC.ListAdded,
  PUSH_TOPIC.ListBought,
  PUSH_TOPIC.Members,
] as const;
export type PushActivityTopic = (typeof PUSH_ACTIVITY_TOPICS)[number];

/** The hour of the day, in the user's time zone, the expiry notification goes out. */
export const EXPIRY_NOTIFICATION_HOUR = 9;

/**
 * The push services a device's endpoint may point at: the server posts to that
 * URL, so any other host would let a client aim it at an address of its
 * choosing. A leading dot admits every subdomain.
 */
export const PUSH_SERVICE_HOSTS = [
  // Chrome, and the browsers built on it, Edge on Android included.
  'fcm.googleapis.com',
  // Firefox.
  'updates.push.services.mozilla.com',
  // Safari, on macOS and on an iPhone's home screen.
  'web.push.apple.com',
  // Edge on Windows, through the Windows Push Notification Services.
  '.notify.windows.com',
] as const;
/** The longest endpoint taken: the services' own are a few hundred characters. */
export const MAX_PUSH_ENDPOINT_LENGTH = 1024;

/**
 * An `ingredients.id`: the Open Food Facts taxonomy's language and name,
 * `en:whole-milk`. The longest in the taxonomy is under 100 characters.
 */
export const MAX_INGREDIENT_ID_LENGTH = 160;
/** A search for an ingredient: about an item name's length. */
export const MAX_INGREDIENT_QUERY_LENGTH = MAX_ITEM_NAME_LENGTH;
/** How many ingredients a search answers with, best first. */
export const INGREDIENT_SEARCH_LIMIT = 20;
/** How many ingredients one lookup by id may name: a page of a household's items. */
export const MAX_INGREDIENT_LOOKUP_IDS = 200;

/**
 * Online stores a shopping list can be ordered from. Each is a provider in the
 * backend (`src/stores/providers/`) that searches the store's catalog and sends
 * it an order its own way; a server offers the ones `STORE_PROVIDERS` enables.
 * Spelled as stored in `shopping_lists.store_provider` and in the URLs.
 */
export const STORE_PROVIDER = {
  /** A built-in store with a small catalog, which accepts every order: for trying the flow out. */
  Demo: 'demo',
  /**
   * ATB (atbmarket.com), through its own website: the catalog as its pages show
   * it, and an order put into the user's own ATB cart, which they link by
   * signing in with their phone.
   */
  Atb: 'atb',
} as const;
export type StoreProviderCode = (typeof STORE_PROVIDER)[keyof typeof STORE_PROVIDER];
export const STORE_PROVIDERS = Object.values(STORE_PROVIDER);

/** How an order stands: sent to the store, taken by it, or turned down. */
export const STORE_ORDER_STATUS = {
  /** Recorded, and on its way to the store. One that stays so was cut off midway: its fate is unknown. */
  Sending: 'sending',
  /** The store took it, under its own number (`StoreOrder.externalId`). */
  Placed: 'placed',
  /** The store turned it down, or could not be reached; `StoreOrder.failure` says why. */
  Failed: 'failed',
  /**
   * In the user's own cart at the store, which takes the order once they
   * finish it on its site (`StoreOrder.externalUrl`): delivery, and payment on
   * receipt.
   */
  InCart: 'in-cart',
} as const;
export type StoreOrderStatus = (typeof STORE_ORDER_STATUS)[keyof typeof STORE_ORDER_STATUS];
export const STORE_ORDER_STATUSES = Object.values(STORE_ORDER_STATUS);

/** Why an order was refused: the `code` of its 4xx or 5xx, which clients word themselves. */
export const STORE_ORDER_ERROR = {
  /** The list is bound to another store now, or to none: the products picked belong to another catalog. */
  StoreChanged: 'store-changed',
  /** An entry ordered is no longer on the list. */
  ListChanged: 'list-changed',
  /** A product picked is no longer sold, or out of stock. */
  ProductUnavailable: 'product-unavailable',
  /** The store answered, and said no. */
  StoreRejected: 'store-rejected',
  /** The store could not be reached, or did not answer in time. */
  StoreUnreachable: 'store-unreachable',
  /** The store orders into the user's own account there, which is not linked, or whose sign-in ran out. */
  AccountRequired: 'account-required',
} as const;
export type StoreOrderErrorCode = (typeof STORE_ORDER_ERROR)[keyof typeof STORE_ORDER_ERROR];

/** How an order form's suggestion for an entry was found. */
export const STORE_MATCH = {
  /** The product this item was ordered as last time, from this store. */
  Remembered: 'remembered',
  /** The store's best hit for the item's name. */
  Search: 'search',
} as const;
export type StoreMatch = (typeof STORE_MATCH)[keyof typeof STORE_MATCH];

/** The longest text a store's catalog is searched for. */
export const MAX_STORE_QUERY_LENGTH = 100;
/** The most products one search answers with. */
export const MAX_STORE_SEARCH_RESULTS = 20;
/** How many other hits an order form offers beside each suggestion, without searching. */
export const STORE_ALTERNATIVES = 5;
/** The most packages of one product an order takes. */
export const MAX_STORE_ORDER_QUANTITY = 99;
/** The longest note an order carries to the store. */
export const MAX_STORE_ORDER_COMMENT_LENGTH = 500;
/** The longest product id a store's catalog may use: theirs, so only its length is checked. ATB's are page slugs. */
export const MAX_STORE_PRODUCT_ID_LENGTH = 200;
/** How many of a list's orders `GET .../orders` answers with, newest first. */
export const STORE_ORDER_HISTORY = 20;

/**
 * Why linking an account at a store failed: the `code` of its 4xx. A store
 * that refuses the phone, or cannot be reached, answers with
 * `STORE_ORDER_ERROR`'s codes.
 */
export const STORE_ACCOUNT_ERROR = {
  /** The store did not take the code from its SMS. */
  WrongCode: 'wrong-code',
  /** No sign-in is waiting for a code: never started, finished, or past `STORE_SIGN_IN_MINUTES`. */
  SignInExpired: 'sign-in-expired',
} as const;
export type StoreAccountErrorCode = (typeof STORE_ACCOUNT_ERROR)[keyof typeof STORE_ACCOUNT_ERROR];

/** How long a sign-in at a store waits for the code from its SMS. */
export const STORE_SIGN_IN_MINUTES = 10;
/** A Ukrainian mobile number, as stores that sign in by phone take it: `+380` and nine digits. */
export const UA_PHONE_PATTERN = /^\+380\d{9}$/;
/** A code from a store's SMS: digits only. */
export const STORE_SIGN_IN_CODE_PATTERN = /^\d{4,8}$/;
