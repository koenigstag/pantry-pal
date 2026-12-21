# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Scope: `@pantry-pal/db` — the database layer. See the root `CLAUDE.md` for
workspace-wide guidance.

## Status: implemented

Thirty-one tables, the transaction layer, seed data, and repositories for users,
refresh tokens, households, members, locations, items (with their units), item events, units,
categories, ingredients, recipes (with staples and cooks), the default storage spaces, shopping lists and their entries,
the OAuth authorization server behind the backend's MCP endpoint, push
notifications' devices and outbox, and orders from online stores with users'
accounts there.

The initial migration has been applied to a real PostgreSQL 18 instance and the
behaviour verified there: the `LEAST(...)` generated column, every CHECK
constraint, the `lower(name)` expression indexes and the partial indexes all
execute as written, and a rollback correctly unwinds writes made through two
separate repositories.

Migration `0001_household_services` adds `app_settings`, soft-deleted locations,
each household's fallback location flag, the composite tenancy foreign key on
`items`, and the `deleted` event type.

Not yet written: the `pg_notify` LISTEN subscriber, and a products repository.

## Commands

```bash
pnpm build        # tsup, ESM only
pnpm type-check   # tsc --noEmit

pnpm db:generate  # drizzle-kit: SQL migrations from the schema
pnpm db:migrate   # apply migrations
pnpm db:seed      # reset and re-create the test household (builds first)
pnpm db:ingredients [file]  # import the Open Food Facts ingredients (downloads unless given the file)
pnpm db:push      # push schema directly (development only)
pnpm db:studio    # browse data
```

The `db:*` commands need a connection. Set `DATABASE_HOST`, `DATABASE_PORT`,
`DATABASE_USER`, `DATABASE_PASSWORD` and `DATABASE_NAME` in `.env.local`
(git-ignored). `resolveConnectionString(env)` composes them — it takes the env
record as an argument, so it lives under `src/` without breaking the
no-`process.env` rule, and the backend can reuse it. A single `DATABASE_URL`
overrides the five, and a shell variable overrides both files, so a one-off
`DATABASE_URL=... pnpm db:migrate` is never silently retargeted by a file on
disk.

drizzle-kit does not read dotenv files itself; `drizzle.config.ts` loads them
with Node's built-in `process.loadEnvFile`. `db:seed` gets the same precedence
from Node's `--env-file-if-exists` flags instead. Neither needs dotenv.

## Test household

`pnpm db:seed` resets `TEST_HOUSEHOLD_ID` (`00000000-0000-4000-8000-000000000001`)
and re-creates it in one transaction: two members with different unit systems,
all eight locations, the shopping list a new household starts with, six products
and 35 items covering every expiry state.
The fixture is `src/fixtures/test-household.ts`, published separately as
`@pantry-pal/db/fixtures` so seed data never enters the main import graph;
`scripts/seed-test-household.mjs` is only glue.

- **Dates are offsets from the run, never calendar dates**, so the data keeps
  its shape whenever it is re-seeded. Do not hardcode a date in a fixture.
- **The reset is a single DELETE** of the household row; everything else
  cascades. Users are upserted, never deleted — deleting one would cascade into
  its refresh tokens and sign a developer out.
- **Several rows exist to catch UIs that read `expires_at`** instead of
  `effective_expires_at`. Mascara is the clearest: its printed date is over a
  year away, but a 180-day period after opening expired it ten days ago. If a
  screen shows Mascara as fresh, that screen is reading the wrong column.
- Fixture barcodes use GS1's restricted-circulation prefix `2`, so they can
  never match a real product lookup.

**Never commit a real host, port, credential or database name.**
`.env.example` ships variable names with empty values.

## Hard constraints

These are deliberate. Changing any of them affects the whole workspace.

- **Framework-free.** Dependencies are `drizzle-orm` and `pg` only — no
  `@nestjs/*`, not even as a peer. Nest wiring belongs in `apps/backend`.
- **Dependency direction is one-way: `db → shared`.** Never the reverse, and
  never `db → apps/*`.
- **No `process.env` under `src/`.** `createDatabase(connectionString)` takes
  the URL as an argument so the backend's `ConfigService` stays the one place
  configuration is resolved. `drizzle.config.ts` is tooling and may read the
  environment.
- **ESM-only**, unlike `@pantry-pal/shared`, which is dual ESM/CJS. The backend
  is CommonJS and reaches this package through Node's `require(esm)` support —
  the same path it already uses for NestJS 12 itself. There is no browser
  consumer, so a CJS build would be dead weight.
- `pg` and `drizzle-orm` are marked `external` in `tsup.config.ts`; the driver
  must not be bundled.

## Schema design

- **Tenancy** via `households` + `household_members` from day one — not a
  `user_id` column. Retrofitting tenancy later is a rewrite.
- **`refresh_tokens` holds one row per signed-in session**, rotated in place: a
  refresh replaces `token_hash` and pushes `expires_at` out, so the row id is the
  session id for its whole life. The refresh token is a JWT whose `jti` changes at
  every refresh, and `token_hash` is that `jti`'s hash, never the token. Signing
  out sets `revoked_at`. Nothing deletes rows yet: the backend plans a pg-boss job
  to purge expired and revoked ones. `users.password_hash` is null for accounts
  made by the development sign-in, which therefore cannot sign in with a password.
- **Tenancy is enforced by foreign keys, not trusted to callers.** `items`
  references `locations(household_id, id)` with a composite key, so an item
  cannot be filed under another household's location. That needs the otherwise
  redundant `UNIQUE (household_id, id)` on `locations` as its target.
- **`products` (catalog, barcode) + `items` (a physical batch with its own
  expiry).** One product, many batches.
- **`locations`** is per-household, copied on creation from
  `default_locations` (seeded: Kitchen / Fridge / Freezer / Pantry / Spices /
  Bathroom / Medicines / Other). Location (_where_) and category (_what_) are
  separate axes — do not collapse them.
- **`default_locations` + `default_location_translations`** hold the storage
  spaces a new household starts with, by `code`, and their names by locale. A
  household's copies are named for its creator's `users.locale`: the exact tag,
  then its language, then the English `name`; nothing references the defaults
  afterwards. `locale` is checked for its form only, `^[a-z]{2,3}(-[A-Z]{2})?$`,
  and the admin DTO accepts `TRANSLATION_LOCALES` from `@pantry-pal/shared`: a
  CHECK generated from that list would need a migration for every new language.
  Names are unique ignoring case, among the defaults and per locale among the
  translations, since a household's names are. At most one default is the
  fallback (`default_locations_fallback_idx`); the admin DTO requires exactly one.
- **`categories` is a lookup table**, like `units`: `items.category` and
  `products.default_category` reference `categories(code)` (`RESTRICT`), so
  adding a category is an INSERT through the admin API. `CATEGORY_SEED` is the
  default list; `other` is the fixed catch-all a new item starts in.
- **`is_edible`**: a category's says whether its items are food or drink, and
  `items.is_edible` copies it — except in `other`, where each item sets its own
  and the category's flag is only the starting value. No constraint can state
  that exception, so the items and categories services keep it.
- **Ingredients** (`ingredients`, `ingredient_names`, `ingredient_parents`) are
  what items are, whatever they are called: `items.ingredient_id` names one,
  optionally, and recipes will name the same rows. Global reference data from
  the Open Food Facts ingredients taxonomy, ODbL, imported by
  `pnpm db:ingredients` (`src/ingredients-taxonomy.ts`, `scripts/import-ingredients.mjs`):
  - **The id is the taxonomy's own**, `en:whole-milk`: text, stable across
    imports, readable in a backup. The importer keeps entries with an English
    name, and drops additives (E numbers), origin and label variants ("rice from
    Italy"), and whole branches nobody keeps on a shelf (flavourings, enzymes,
    vitamins, grape varieties, …): about 4,200 of 6,600.
  - **Names in the app's languages only** (`SUPPORTED_LANGUAGES` in shared): one
    primary per language, which readers of it see, and synonyms, which only search
    reads. English rows are among them, so a search reads one table.
    `search_name` is the name folded by shared's `searchText` (lowercase, no
    accents or stress marks), computed by the importer since `unaccent` is not
    immutable and cannot be indexed; a GIN trigram index serves `LIKE '%…%'` and
    `%`, so migration `0011` creates `pg_trgm`.
  - **Names the taxonomy lacks** come from `data/ingredient-names.<language>.json`
    (ODbL too; see `data/README.md`). The taxonomy's primary name wins, and a
    translation then only adds synonyms, except for the few names
    `data/ingredient-overrides.<language>.json` puts first ("гречка", not the
    taxonomy's "ядрица"). Russian and Ukrainian have one for every
    ingredient: for Russian about 950 from the taxonomy and the rest machine
    translated and reviewed; for Ukrainian about 620 from the taxonomy and 3,800
    translated on 2026-12-21 (`data/README.md`). Names in Russian and Ukrainian are tidied on import: stress marks
    and Latin lookalike letters inside Cyrillic words go, and a common noun loses
    its capital (`cли́вочное ма́сло` → `сливочное масло`).
  - **Not every entry is an ingredient**: list numbering (`en:no1`), colour words
    and label jargon are dropped by id (`NOT_AN_INGREDIENT_ID`).
  - **Search** (`IngredientsRepository.search`) looks in every stored language —
    households type in two, and English fills the taxonomy's gaps — and ranks the
    whole name, its start, a later word's start, anywhere, then only alike; within
    each, the reader's language, then English. Near twins the reader's language
    names alike (whiskey and whisky) appear once, the better ranked. The
    taxonomy's own translations are uneven: German has about 2,700 primary
    names, French 3,100, Spanish 2,000; English, Russian and Ukrainian all.
  - **A re-import never deletes an ingredient**, since items may name any
    (`items_ingredient_id_ingredients_id_fk`, `RESTRICT`). Names and parents are
    replaced whole, so one the taxonomy dropped keeps its English `name` for
    display but leaves search.
  - **`ingredients.category`** is the category an item tagged with it most likely
    belongs in (cheese → `dairy`), so the item form can fill it in. The importer
    works it out from `CATEGORY_BRANCHES`: the nearest of a few taxonomy branches
    above the entry decides, ties going to the first listed, plus juices by id,
    which the taxonomy files only under their fruit. About two thirds get one;
    oils, sugar, honey, nuts and the like get none, and canned, frozen and the
    non-food categories are never chosen. `SET NULL`, so a category stays
    deletable; a code the database lacks is left out at import.
  - **`ingredient_parents`** is the taxonomy's hierarchy, a graph (a row may have
    several parents). Recipe matching reads it upwards
    (`RecipesRepository.stockedIngredientIds`), so that cheddar satisfies a
    recipe asking for cheese.
  - **`IngredientsRepository.resolveName`** takes a recipe's name for one
    ingredient: equal, then by word stems, then by trigrams; see the backend's
    Recipes section.
- **Locations are soft-deleted.** The items foreign key is `RESTRICT` and counts
  consumed, discarded and soft-deleted rows too, so a hard delete would be
  impossible for any location that ever held an item. The case-insensitive name
  index is partial (`WHERE deleted_at IS NULL`), so a deleted name can be reused.
  `sort_order` is display order, rewritten densely by a reorder.
- **Every household has one fallback location**, "Other" (`is_fallback`): where
  a deleted location's active items go unless the caller names another. It can
  be reordered, never renamed or deleted, so things always have somewhere to go.
  The database allows one per household (`locations_household_fallback_idx`)
  and refuses soft-deleting it (`locations_fallback_not_deleted`); renaming is
  refused by the backend, because a CHECK cannot see the old name. Households
  get it on creation, from the default flagged `is_fallback`.
- **Shopping lists** (`shopping_lists`) are per-household and named, unique
  ignoring case with archived lists included, so restoring one never collides;
  deleted lists are left out, so their names are free again.
  **`shopping_list_entries`** holds an item and how many to buy, at most once per
  list among entries still on it (`shopping_list_entries_list_item_idx`, partial),
  so an item taken off can go back on as a new row. The item is referenced, never
  copied: putting the shopping away restocks that same row, even one used up
  meanwhile. Both tables carry composite tenancy keys like `items`, which is why
  `items` has the otherwise redundant `UNIQUE (household_id, id)`. A household
  starts with one list, "My shopping list" in its creator's language, which the
  backend creates with it; nothing marks that list afterwards.
- **`items.default_shopping_list_id`** names the list an item goes on when it runs
  out. Its key (`items_default_shopping_list_household_fk`) keeps the default
  inside the household. Since lists are soft-deleted it no longer stops a delete,
  so `ShoppingListsService` clears those defaults itself, first, and announces
  each item: a default pointing at a deleted list would otherwise linger unseen.
- **Lists and entries are soft-deleted** (`deleted_at`), like locations and items,
  though no history points at them: the frontend's offline mirror has to be told
  that a row is gone, and a row that vanished says nothing. So nothing cascades
  from a list any more — `ShoppingListEntriesRepository.deleteForList` takes its
  entries — and every read leaves deleted rows out, except `changedSince`.
  **`archived_at`** freezes a list instead of deleting it; the column only records
  it, and the backend refuses writes to a frozen list.
- **Sync pulls walk `(household_id, updated_at, id)`**, indexed on every table the
  mirror replicates (`*_sync_idx`). `changedSince` compares row-wise, so rows that
  share a timestamp are each walked once, and returns `updated_at` as text to the
  microsecond (`syncStamp`): a checkpoint built from a JS `Date`, which keeps
  milliseconds, would sit just before its own row. Deleted rows are included —
  they are the tombstones.
- **Quantity is how many, then what is inside one**, so `2 cans × 400 g` can be
  represented: how many units, counted in `items.unit`, then `size_value` +
  `size_unit`. The units are rows of `sub_items`; see Products, items and
  sub-items below.
- **Things are counted, never weighed.** `items.unit` must be a count unit:
  `pcs`, `pill`, or a container such as `bottle`, `can`, `jar`, `pack`, `box`,
  `bag`, `tube` or `blister`. A mass or volume goes in the size, whose unit may
  be of any kind, so rice is `1 bag × 2 kg`. The database enforces it:
  `items_unit_count_fk` references `units(code, kind)` from `(unit, unit_kind)`,
  and `unit_kind` is a column pinned to `'count'` by a DEFAULT and a CHECK,
  because a foreign key can only compare columns. The target needs the otherwise
  redundant `UNIQUE (code, kind)` on `units`, and the same key refuses changing
  the kind of a count unit in use. `products.default_unit` follows the same rule
  (`products_default_unit_count_fk`).
- **Quantity is a count of rows** — an item's active `sub_items` — so it is a
  whole number, and so is `item_events.quantity_delta`. A fractional amount is a size: a 1.5 kg bag of
  flour is `1 bag` with `size_value 1.5` in `kg`. `size_value` stays
  `numeric(10, 3)`. The shared DTOs enforce the same rule with `@IsInt()`.
- **`units` is a lookup TABLE**, not an enum, with FKs from `items.unit`,
  `items.size_unit` and `products.default_unit` (code/label/kind/system/factor).
  Adding `fl_oz_us` or a `carton` is an INSERT, not a migration. A count unit's
  label is its singular noun; the frontend's message catalog pluralises the ones
  it knows. `factor` exists but nothing reads it yet — conversions are deferred.
- **`sub_items.effective_expires_at`** is
  `GENERATED ALWAYS AS (LEAST(expires_at, opened_at + period_after_opening_days)) STORED`.
  **Expiry status must read this column, not `expires_at`** — otherwise an
  opened item reports fresh until its printed date. An item shows its lead
  unit's: the active unit that expires first.
- **Soft delete** (`deleted_at`) plus a `(household_id, updated_at)` index, so a
  reconnecting WebSocket client can fetch a delta rather than a full snapshot.
- **Realtime via `pg_notify`**, ids only (8 KB payload cap). NOTIFY is
  transactional, so a rolled-back write cannot leak a phantom event.
- **`push_devices`** is a browser registered for notifications: its endpoint
  (unique), its keys, its topics (`text[]`, checked against `PUSH_TOPICS`) and
  the day it last had the expiry notification. It references `users` and the
  `refresh_tokens` session that registered it, both cascading, and nothing of a
  household: who hears about a household is decided by `household_members` when
  a notification goes out, so only members there at the time are told
  (`targetsInHousehold`'s `joinedBy`). `claimExpiryDue` claims a day's devices
  in one `UPDATE … RETURNING` with `SKIP LOCKED`.
- **`shopping_lists.store_provider`** names the online store a list is ordered
  from, a provider's code, checked for its form only
  (`shopping_lists_store_provider_format`): a CHECK built from `STORE_PROVIDERS`
  would need a migration for every new store, and a code the backend stops
  offering reads as unavailable. **`store_product_links`** remembers, per item
  and store, the store's product it was last ordered as (keyed `(item_id,
provider)`, tenancy by `(household_id, item_id)`), replaced by every order.
  **`store_orders`** records each order sent, under the client's id so a request
  sent twice finds the first: its status (`STORE_ORDER_STATUSES`), the store's
  number and link, its lines as a JSON copy of what was sent, names and prices
  in minor units included, and the total. It references its list by
  `(household_id, list_id)`; lists are soft-deleted, so that only cascades with
  the household, and the author is set null when their account goes.
  **`store_accounts`** holds a user's own account at a store that orders into
  one (ATB), one row per user and store: `pending` while a sign-in waits for the
  code from the store's SMS (`expires_at` set, and only then:
  `store_accounts_pending_expires`), `linked` after. `secret` is the backend's
  sealed state — the sign-in's, then the store's session — which this package
  never reads; the phone is not kept, only a masked `label`. It references
  `users` alone, cascading: the account is the user's, not a household's.
- **`push_outbox`** holds what members did that others may hear of, written in
  the write's own transaction and taken a whole group at a time by
  `claimReady`'s `DELETE … RETURNING`, so two runs take disjoint rows. Its item,
  list and member ids are bare, without foreign keys: by the time a row goes out
  what it names may be gone, and the notification leaves it out.

### Why `text` + CHECK rather than `pgEnum`

`ALTER TYPE ... ADD VALUE` cannot run in the same transaction that adds it,
which breaks Drizzle's transactional migrations. Use `text` with a CHECK
constraint generated from the shared constants, or a lookup table.

### Value sets live in `@pantry-pal/shared`

`HOUSEHOLD_ROLE`, `ITEM_STATUS`, `ITEM_EVENT_TYPE`, `UNIT_KINDS`, `UNIT_SYSTEMS`
and `UNIT_SYSTEM_PREFERENCES` are defined in `shared/src/constants.ts` and
imported by the schema, never redefined here. The
request DTOs and the frontend need the same lists the CHECK constraints are
generated from, and neither can depend on this package.

### Value sets are const objects, never TS `enum`

Follow the `PANTRY_EVENT` shape used in `@pantry-pal/shared`:

```ts
export const ITEM_STATUS = { Active: 'active', Consumed: 'consumed' } as const;
export type ItemStatus = (typeof ITEM_STATUS)[keyof typeof ITEM_STATUS];
export const ITEM_STATUSES = Object.values(ITEM_STATUS);
```

String enum members are not assignable from plain `string`, and every value here
arrives as one — from JSON bodies, WS payloads and Drizzle's `text()` columns —
so an enum forces `as` casts at every boundary. The runtime array is also needed
to generate the SQL CHECK constraints, and `enum` is not erasable syntax
(`isolatedModules` is set workspace-wide). Plain `as const` arrays are fine
where no named access is wanted (`UNIT_KINDS`, `UNIT_SYSTEMS`).

## Transaction design

Repositories are plain classes that never know about transactions. A Proxy
resolves `db` to an `AsyncLocalStorage`-held transaction at property-access
time — **bind methods to the real object**, because Drizzle's private fields
throw when accessed through a Proxy.

`@Transactional()` decorates service methods, modelled on
`typeorm-transactional`, supporting REQUIRED / REQUIRES_NEW / MANDATORY /
NESTED. Write it in **legacy decorator form**: the backend sets
`experimentalDecorators` for Nest, so the two must agree. Use it on service
methods only: above a Nest route decorator it would replace the function that
carries the route metadata.

`runOnCommit(callback)` defers a side effect until the outermost transaction
commits, or runs it at once outside one. It is dropped on rollback, including
the rollback of a NESTED savepoint; a released savepoint hands its callbacks to
the enclosing transaction. Callbacks must not throw — the write is durable by
then. The backend's realtime broadcasts go through it.

Repositories lock rows explicitly where a service reads before it writes
(`HouseholdsRepository.lock`, `LocationsRepository.lock`, `ItemsRepository.lock`
and `lockMany`, `ShoppingListsRepository.lock`, `ShoppingListEntriesRepository.lockMany`),
and every `update()` treats an empty patch as a no-op — Drizzle itself throws
"No values to set" on an empty SET, `$onUpdate` columns notwithstanding.
`lockMany` locks in id order, so two callers locking overlapping rows cannot
deadlock on each other.

## Errors

`findPostgresError(error)` walks the `cause` chain (Drizzle wraps driver errors
in `DrizzleQueryError`) and returns the SQLSTATE, constraint, table and detail.
It recognises the driver error by shape, so callers need no `pg` import.
`PG_ERROR` names the codes worth translating, `40P01` (a deadlock, rolled back
whole) among them.

## Migrations

drizzle-kit orders statements by kind, not by dependency. In `0001` it emitted
the composite foreign key before the `UNIQUE (household_id, id)` it points at,
which Postgres rejects; the file is hand-ordered and says so. Read a generated
migration before applying it, especially when it adds a key and its target
together.

**`0000` was edited in place** twice on 2026-09-16, with both snapshots updated
to match, at the user's request rather than adding migrations:

1. `items.quantity` and `item_events.quantity_delta` became integers.
2. Count units: `units_code_kind_unique`, `items.unit_kind` with
   `items_unit_count_fk` and `items_unit_kind_count`, the same pair on
   `products.default_unit`, and `products.package_label` removed. The
   `items_size_only_count` CHECK is gone, since a size no longer depends on the
   unit.

**`0001` was edited in place** the same day, following that choice, for the
fallback location: `locations.is_fallback`, `locations_household_fallback_idx`
and `locations_fallback_not_deleted`. Its statements are drizzle-kit's own —
generated as a temporary `0002`, moved into `0001` beside the other location
changes, with `0002`'s snapshot becoming `0001`'s.

The migrator never re-runs an applied migration, so a database created before
any of these edits keeps the old columns and constraints: drop and re-create it
(`db:migrate`, then `db:seed`) instead of expecting a migration to fix it.
`drizzle-kit generate` reporting no changes confirms the latest snapshot; the
edited `CREATE TABLE` statements were also compared against a from-scratch
generation.

`0002_categories` and `0003_edible` are new migrations, not in-place edits, so
an existing database upgrades with `db:migrate`. Both are hand-edited, and say so:

- `0002` inserts the default categories between the `CREATE TABLE` and the
  foreign keys that replace the old CHECKs, or existing items would violate them.
- `0003` flags the inedible categories, then adds `items.is_edible` in three
  steps — nullable, backfilled from each item's category, then `NOT NULL` —
  because drizzle-kit's one-statement `ADD COLUMN ... NOT NULL` fails on a table
  with rows.

Both were verified on a database migrated to `0001` and seeded before them.

`0004_birth_date` adds the nullable `users.birth_date`, exactly as drizzle-kit
generated it. It has no CHECK: the range ends today, which a CHECK cannot
compare with, so the DTO checks it.

`0005_default_locations` creates the default storage space tables, inserts
`DEFAULT_LOCATION_SEED` as it stood then, and drops `app_settings`, whose only
key the tables replace. It is hand-assembled, and says so: drizzle-kit asks
whether a new table is a dropped one renamed, a prompt that needs a TTY, so the
drop and the new tables were generated as two migrations and merged into one,
the second one's snapshot becoming `0005`'s. `drizzle-kit generate` reporting no
changes confirms that snapshot.

`0006_shopping_lists` adds both shopping tables and `items.default_shopping_list_id`,
then gives every existing household the list a new one starts with. It is
hand-edited in two places, and says so:

- It is hand-ordered: drizzle-kit emitted `items_household_id_id_unique` last,
  after the entries' foreign key that references it, as it did in `0001`.
- The backfill is hand-added. Each list is named for the `users.locale` of its
  household's creator, from a `CASE` holding the names `defaultShoppingListName`
  in `@pantry-pal/shared` gave then: the exact tag, then its language, then
  English. A copy, so that changing the names later never changes a migration.

Verified on PostgreSQL 18 over a database migrated to `0005`, with items in it,
and with households whose creators use every supported language and one without
a translation (`pt-BR`, which gets English). Also verified in a rolled-back
transaction: the tenancy keys, the one-entry-per-item index, the quantity check,
refusing to delete a list that is still a default, and deleting a household that
holds lists, defaults and entries.

`0007_offline_sync` prepares the tables the frontend's offline mirror replicates:
`deleted_at` on `shopping_lists` and `shopping_list_entries`, whose name and
one-entry-per-item indexes become partial (`WHERE deleted_at IS NULL`), and a
`(household_id, updated_at, id)` index on items, locations, lists and entries.
It is drizzle-kit's own output, in its order: the old indexes are dropped before
the columns they will filter on are added. Verified over a database migrated to
`0006` holding lists and entries, which all came through live, and in a
rolled-back transaction: a live duplicate entry is still refused, an item taken
off a list goes back on as a new row beside its tombstone, and a deleted list's
name is free again.

`0008_sub_items` moves each item's quantity and dates into units: one `sub_items`
row per piece, carrying the item's dates, and one consumed row for an item at
quantity 0, so it keeps showing them. It is hand-edited in two places, and says
so:

- The data move is hand-added, after the new tenancy keys so they check every
  unit, and before the item columns are dropped.
- It is hand-ordered: drizzle-kit dropped `effective_expires_at` last, but
  Postgres refuses to drop a column a generated column still reads, so it goes
  first.

Verified on PostgreSQL 18 over a database migrated to `0007` holding items of
every shape — several units, opened with a period after opening, at quantity 0,
used up, soft-deleted, above the new limit, without dates — with list entries and
events: every item read back through `ItemsRepository` exactly as before, dates,
status and `updated_at` included, in the same list order. On a database migrated
from empty and seeded, the API check scripts from the offline sync work (35 pull,
37 push, 82 shopping) all pass, as do 30 checks of what each write does to the
units, among them the `sub_items` constraints in a rolled-back transaction.
`drizzle-kit generate` reports no changes.

`0009_oauth` adds `oauth_clients`, `oauth_authorizations` and `oauth_grants`
(`schema/oauth.ts`, `OAuthRepository`), exactly as drizzle-kit generated them.
They reference `users` and nothing of a household: an OAuth grant is the user's,
and the backend checks membership on every MCP call. Codes and tokens are
stored as their SHA-256 only. Applied on PostgreSQL 16 over a database migrated
to `0008` and seeded, and exercised through the backend's whole OAuth flow.

`0010_push` adds `push_devices` and `push_outbox` (`schema/push.ts`,
`PushDevicesRepository`, `PushOutboxRepository`), exactly as drizzle-kit
generated them. Applied on PostgreSQL 18 to a database migrated from empty and
seeded, and exercised through the backend's push flow end to end: registering,
the outbox and its grouping, the expiry claim, and devices going with their
session.

`0011_ingredients` adds the three ingredient tables, `ingredients.category` and
the nullable `items.ingredient_id` with its key and a partial index. Written as
`0009` on its branch, it was renumbered after `0009_oauth` and `0010_push` reached
`main`, before it was ever released. It is drizzle-kit's own
output with one hand-added statement first, `CREATE EXTENSION IF NOT EXISTS
pg_trgm` (a trusted extension, so the database's owner may create it), which the
trigram index needs. Verified on PGlite (PostgreSQL 17 compiled to WebAssembly,
with its `pg_trgm`), not on PostgreSQL 18: every migration from empty, the seed,
the real taxonomy imported twice (idempotent), and the API checks of the backend
and the frontend over it. `drizzle-kit generate` reports no changes.
Renumbered, `0011` and `0012_recipes` were applied from empty on PostgreSQL 16
after `0010_push`, with the seed and the taxonomy as of 2026-12-20 imported twice:
4,422 ingredients, 4,212 of them with a Russian name; the rest were added to the
taxonomy after `data/ingredient-names.ru.json` was written.

`0012_recipes` adds `recipes`, `recipe_translations` and `recipe_favourites`,
exactly as drizzle-kit generated them; verified on PostgreSQL 16 from empty with
the seed. A recipe is Cooklang text plus the `jsonb` document the backend parses
from it; `household_id` NULL marks a recommendation, as for `products`.
`recipes_household_source_url_idx` (partial) keeps one copy of a page per
household. That a favourite names a recommendation is the backend's to keep.

`0013_cooking` adds `household_staples` (what a household always has: its
household and an ingredient, `RESTRICT` like items'), `recipe_cooks` (a "Cooked"
under the client's key, with each unit's state before and after, for undo) and
`recipes.slug` with a partial unique index over recommendations, by which the
backend's starter catalogue finds its rows. Exactly as drizzle-kit generated it;
applied on PostgreSQL 16 over a database at `0012` holding recipes.

`0014_stores` adds `shopping_lists.store_provider`, `store_product_links` and
`store_orders` (`schema/stores.ts`, `StoreProductLinksRepository`,
`StoreOrdersRepository`), exactly as drizzle-kit generated them. Applied on
PostgreSQL 16 to a database migrated from empty and seeded, and exercised
through the backend's ordering routes; `drizzle-kit generate` reports no changes.

`0015_store_accounts` adds `store_accounts` and widens `store_orders_status_check`
to `in-cart`, exactly as drizzle-kit generated it; applied on PostgreSQL 16 over
a database at `0014` and exercised through the backend's routes.

## Resolved: categories are a table

Categories used to be a CHECK generated from a shared constant, so adding one
needed a migration while adding a unit did not. `0002_categories` promoted them to
a lookup table like `units`, and the asymmetry is gone.

## Products, items and sub-items

Designed on 2026-09-17. **Step 1 is built** (2026-09-18, migration `0008`): every
unit of an item is a `sub_items` row, behind an `ItemsRepository` whose API and
row shape did not change. **Step 2 is built** (2026-09-22, no migration): units
reach clients inside their item and are written one at a time. Products and
translated names are designed, not built.

Today one `items` row mixes what a thing is, where it is, and the state of its
units. The design splits that into layers:

```
products, household_id NULL   catalog: admin-curated templates with translated names
   │ copied the first time a household uses one (source_product_id)
products, household_id set    the household's thing: name, brand, category, unit, size
   │ one item per location that holds it
items                         a group in a place: product, location, notes
   │ one row per unit
sub_items                     a unit: dates, period after opening, fill, status
```

A household's toothpaste is one product with two items: Bathroom, holding an
opened tube at 60%, and Pantry, holding the spare. Each item has one sub-item.

### Sub-items: built in step 1

- **Every unit is a row** of `sub_items`: `household_id`, `item_id`, `expires_at`,
  `opened_at`, `period_after_opening_days`, the generated `effective_expires_at`
  (the same expression, over the unit's own columns), `fill_percent`, `status`,
  timestamps and `deleted_at`. `items` lost `quantity`, the three dates and
  `effective_expires_at`; `items_expiry_idx` became `sub_items_expiry_idx`.
- **Quantity is derived, never stored:** the count of an item's active, non-deleted
  units. Every item has at least one unit — creating one needs a quantity of at
  least 1, units are only consumed or soft-deleted, and `0008` gave items at
  quantity 0 one consumed unit to hold their dates.
- **`items.status` stays: it is the whole item's lifecycle**, and a unit's status
  is its own. Stepping a quantity down consumes units; using up, throwing out and
  restoring an item change only the item's status, so an item can stay on the
  shelf with no units left, and restoring brings back exactly the units it had —
  both as before units existed. (The design first moved status to units only; it
  stayed on items too because "on the shelf, quantity 0" and restoring need it.)
- **`ItemsRepository` still reads and writes one row per item** (`ItemRow`): the
  `items` row plus two lateral subqueries (`itemRowSelection` in
  `repositories/item-rows.ts`), the active-unit count and the **lead unit** — the
  active unit that expires first, else, with none active, the unit changed last —
  whose dates the row shows. Writing a quantity consumes the units that should go
  first (opened, then soonest to expire, then oldest) or adds units — copies of
  the lead unit in step 1, fresh ones since step 2; writing dates sets them on
  every active unit, or with none left on the lead unit. So the backend services,
  the sync layer and the offline mirror read items as before.
- **Units in states of their own** are written by `createWithUnits` and
  `addUnits`: for imports (the backend's Data sheet) and, since step 2, for the
  API and the offline mirror, under the client's ids when it names them. Each
  unit keeps its dates and fill as given, so two units of one item can expire on
  different days or one can be opened. The row shows the lead unit's, and a later
  date write sets every unit's again. `undelete` brings back a soft-deleted item
  for a restored backup, its units as they were; `listActiveUnits`, `findUnitIds`
  and `findAnyByIds` serve the export and the restore.
- **Any unit write touches `items.updated_at`**, because a sync pull finds changed
  items by that column alone. `ItemsRepository.update` always writes the `items`
  row, units or not, and so does `addUnits`.
- **Fill** is `smallint NOT NULL DEFAULT 100`, `BETWEEN 1 AND 100` — an empty unit
  is consumed, not kept at 0 — with `fill_percent = 100 OR opened_at IS NOT NULL`,
  because a partly used unit has been opened. Imports wrote it first; since step 2
  the API sets it per unit. The bounds are `MIN_FILL_PERCENT` and
  `FULL_FILL_PERCENT` from shared, which the CHECKs are built from: the same SQL
  as `0008` wrote, so no migration.
- **Tenancy is a key:** `(household_id, item_id)` references
  `items(household_id, id)` (`items_household_id_id_unique`), `ON DELETE CASCADE`.
- **`item_events.sub_item_id`** (nullable) names the unit an event is about. Every
  write to one unit records an event naming it (step 2); whole-item writes leave
  it null.
- **`MAX_ITEM_QUANTITY` dropped from 10,000 to 100**: it is now also how many rows
  one item holds. A larger count is a size, `1 box × 200 pcs`. The offline mirror
  uses the constant only to clamp merged quantities, not in its RxDB schema, so
  existing mirrors open unchanged. `ItemsService.restock` never clamps an item
  below what it holds, so one filled past 100 before the change keeps its units.
  Sizes kept the old bound under a name of their own, `MAX_SIZE_VALUE` (10,000): the
  DTOs first held `size_value` to `MAX_ITEM_QUANTITY` too, so a 250 g pack was
  refused once that dropped to 100.

### Sub-items: built in step 2

- **An `ItemRow` carries its units:** `subItems`, the active ones, oldest first,
  read as JSON in the same lateral subquery that counts them (`itemRowSelection`),
  so one statement sees the count and the units alike. Their instants are
  formatted as JavaScript's `toISOString()` writes them.
- **`SubItemsRepository` changes units one at a time:** dates, fill and status
  (`update`), and deleting one added by mistake (`softDelete`). Callers hold the
  item's lock (`ItemsRepository.lock`) first, and every write moves the item's
  `updated_at`. New units in states of their own go through `createWithUnits`
  and `addUnits`, whose `NewUnitInput` takes the client's id.
- **A higher quantity adds fresh units:** unopened, full, with the printed date and
  period after opening of the newest active unit, or with none active the lead
  unit's (`FRESH_UNIT_SOURCE_ORDER`). Step 1 copied the lead unit, opened state
  and fill included.
- The API, the sync protocol and the offline mirror for units are described in
  `apps/backend/CLAUDE.md` and `apps/frontend/CLAUDE.md`.

### Products

- **One table, two roles.** A catalog row (`household_id` NULL) is a template,
  curated through the admin API like categories. A household row is that
  household's thing. Households cannot write catalog rows, which is why they
  need rows of their own: homemade jam has no catalog entry but must still be
  linkable across locations.
- **Shared fields move here from `items`:** name, brand, category, `is_edible`,
  unit and size. Two placements of one thing cannot disagree, and a rename
  applies everywhere. `default_category` and `default_unit` become the product's
  own `category` and `unit`; `default_shelf_life_days` stays.
- **Using a template copies it** into a household row that keeps
  `source_product_id`, so an admin editing the catalog never changes a
  household's products.
- **Barcode uniqueness needs `NULLS NOT DISTINCT`.** Today's
  `products_household_barcode_idx` is unique on `(household_id, barcode)`, but
  Postgres treats NULLs as distinct, so two catalog rows can share a barcode.
  The bug was reproduced, and the fix verified, on PostgreSQL 18.

### Translated names

Modelled on `default_location_translations`, which was built after this was
designed and already solves the same problem for storage spaces.

- **`product_translations`** holds `product_id`, `locale` and `name`, with the
  primary key `(product_id, locale)`, cascading from `products`. Translations
  belong to catalog rows and are written through the admin API. A table rather
  than a `jsonb` column keeps searching in one language, listing what is still
  untranslated, and adding a language simple.
- **Search as you type** uses an index on
  `(locale, lower(name) text_pattern_ops)`. The operator class matters: when the
  database collation is not C, Postgres uses an index for `LIKE 'том%'` only if
  it was built with `text_pattern_ops`.
- **`locale` is checked for format only**, `^[a-z]{2,3}(-[A-Z]{2})?$`, as for
  default locations, and the admin DTO accepts `TRANSLATION_LOCALES` from
  `@pantry-pal/shared`. A CHECK generated from that list would need a migration
  for every new language.
- **A name resolves in three steps:** the exact tag (`fr-CA`), then its language
  (`fr`), then `products.name`, the catalog's English base name — the lookup
  `pickTranslation` in `@pantry-pal/shared` already does for default locations.
  Most translations are language-only rows; a regional row exists only where the
  wording differs: corn is _maïs_ in France but _blé d'Inde_ in Quebec.
- **Only names are translated in the database.** Categories and units are codes
  that the frontend's message catalogs translate, and brands stay as they are.
- **A household row copies the name** resolved in the language of the member who
  used the template. Members of one household can have different
  `users.locale`, but a change is broadcast once to the household's WebSocket
  room, so a name resolved on the server could only be in one language.
  `source_product_id` leaves room to show catalog names in each member's
  language later, resolved on the client.

### Items

- **An item is a group of units placed in one location:** `household_id`,
  `product_id`, `location_id`, `notes`, status, timestamps and `deleted_at`.
  Location stays on the item, never on a sub-item.
- **Every item has a product** (`product_id NOT NULL`). Adding something new
  creates a household product first.
- **Items use only their own household's products:**
  `(household_id, product_id)` references `products(household_id, id)` — the
  pattern locations already use — with `UNIQUE (household_id, id)` on `products`
  as the target. A catalog row's `household_id` is NULL, so it never matches;
  verified on PostgreSQL 18.
- **At most one item per product per location:** unique
  `(product_id, location_id)` among non-deleted items. "The toothpaste in the
  Pantry" is always one card. Moving a unit to another location means finding or
  creating that location's item, then changing the sub-item's `item_id`.

### Outside the schema

Step 1 changed nothing a client sees; step 2 shows the units. The products step
changes what an item is: its name,
category, unit and size come from its product, and the item edit form edits the
product, so a rename applies in every location. Shopping list entries name items,
so they keep working, but whether running out should consider a product's other
locations (the spare in the pantry) is a question for that step.

### Migrations

- **`0008_sub_items` (built)** carries data, although the design said no database
  held any worth keeping: the backend has been live on the VPS since 2026-09-17.
  See Migrations for how it was assembled and verified.
- **The products step (next migration)** adds `UNIQUE (household_id, id)` to
  `products` before the key that references it — drizzle-kit has emitted a key
  before its target — and turns each existing item's own name, category, unit and
  size into a household product.

### Open decisions

1. ~~What the first implementation step covers.~~ Decided 2026-09-18 while the
   user was away: the database layer alone, behind an unchanged API, on a branch
   built over the offline sync work (PR #4), whose sync pull and push read the
   same items code. Revisit if that order does not suit.
2. ~~The stepper and a typed quantity.~~ Decided 2026-09-21: **+** adds an
   unopened, full unit with the newest unit's printed date and period after
   opening; **−** consumes the unit that should go first. No quantity is typed for
   an existing item any more: the stepper, Add more and each row of units in the
   details change them, so nothing has to ask which units a lower number takes.
3. ~~Showing identical units.~~ Decided 2026-09-21: units in the same state are
   one row, and a row's actions take one of them.
4. ~~An item whose last unit is consumed or moved out.~~ Settled by step 1: it
   stays on the shelf, as an item at quantity 0 always has. Moving out comes with
   the products step.
5. **Moving units:** a `moved` event, and whether it belongs to the source item,
   the target, or both.
6. **Using the same catalog entry twice:** reuse the household's existing copy.
   A unique `(household_id, source_product_id)` would guarantee it.
7. **A default period after opening on products,** so a template pre-fills it,
   alongside `default_shelf_life_days`.

## Deferred

Medicine metadata (dosage and lot go in `notes` for now), row-level security,
unit conversions, and an `attributes jsonb` column.
