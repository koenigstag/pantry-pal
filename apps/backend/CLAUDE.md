# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Scope: `@pantry-pal/backend` — NestJS HTTP + WebSocket API. See the root
`CLAUDE.md` for workspace-wide guidance.

## Commands

```bash
pnpm dev          # nest start --watch
pnpm build        # nest build (tsc builder)
pnpm start        # node dist/main.js
pnpm type-check   # tsc --noEmit
pnpm test         # vitest run: src/**/*.spec.ts, no database needed
```

Served at `http://localhost:3001/api/v1`; socket namespace `/pantry`.
`GET /api/v1/health` is the liveness route. The database must be migrated first
(`pnpm --filter @pantry-pal/db db:migrate`); `pnpm db:seed` there adds a test
household whose owner is `owner@pantry-pal.test`. Seeded users have no password:
get a session for one with `POST /api/v1/auth/dev-sign-in` (`DEV_AUTH=true`).

## Module format — read before touching tsconfig

**NestJS 12 ships ESM-only.** This package still emits **CommonJS**, which works
only because Node >= 22.12 supports `require()` of ESM.

That is why `tsconfig.json` uses `"module": "nodenext"` with
`"moduleResolution": "nodenext"` — it is what lets `tsc` model that behaviour
_and_ resolve package `exports` subpaths. Plain `"commonjs"` + `"node10"` still
compiles and runs, but cannot resolve `@pantry-pal/shared/dto` and will fail
with a confusing "could not be resolved under your current moduleResolution"
error. The package is deliberately **not** `"type": "module"`. `@pantry-pal/db`
is ESM-only too and arrives through the same `require(esm)` path.

`emitDecoratorMetadata` and `experimentalDecorators` are required here — Nest
resolves providers from decorator metadata at runtime. `useDefineForClassFields`
must stay `false` for constructor parameter properties to behave.

## Layout

```
src/
  database/     DatabaseModule (@Global): pool, transactional proxy, repositories;
                Postgres error -> HTTP translation
  auth/         AccessGuard (global, Passport JWT), sign-up/sign-in/refresh/sign-out,
                SessionsService, IdentityService, @Public/@AdminOnly, /me and its password
  common/       request context: @CurrentUser, @CurrentMembership, Membership
  households/   households + members, MembershipService, HouseholdAccessGuard
  locations/    per-household locations: CRUD, reorder, soft delete
  items/        per-household items and their event history; running out, restocking
  shopping-lists/ lists and their entries: the editor's save, archiving, putting away
  stores/       online stores: a provider per store, binding a list to one, the order form, orders
  sync/         the offline mirror: pulls since a checkpoint, pushes through the services
  data/         the Data sheet: an .xlsx backup out; imports in, from a backup or KitchenPal
  assistant/    the text assistant: Claude reads what someone wrote and proposes changes
  changes/      ChangesService: reads a household for an assistant, applies a set of its actions
  oauth/        the OAuth 2.1 storage behind MCP, consent answers, connected apps
  mcp/          the MCP endpoint and its tools, mounted at the origin with the OAuth router
  recipes/      recipes as Cooklang: the household's own, imported from web pages, and recommendations;
                the starter catalogue (catalogue/<slug>/<language>.cook); cooking: staples, buying, "Cooked"
  units/        GET /units (public reference data)
  categories/   GET /categories (public reference data)
  ingredients/  GET /ingredients: search and lookup (signed in; imported reference data);
                IngredientNameIndex, every name in memory: what an item's name says it is
  default-locations/  the storage spaces a new household starts with, and their translations
  admin/        /admin/units, /admin/categories, /admin/default-locations, /admin/recipes, /admin/users (passwords)
  realtime/     ChangeFeed, PantryGateway, Socket.IO adapter, WS exception filter
  push/         Web Push: devices, the activity outbox, the jobs that send, message catalog
  jobs/         JobsService: recurring jobs on pg-boss
```

### Routes

```
POST                   /auth/sign-up  /auth/sign-in                   public; 10/min per client address
POST                   /auth/refresh  /auth/sign-out                  public; 30/min; body: refreshToken
POST                   /auth/dev-sign-in                              DEV_AUTH=true only, else 404
GET    PATCH           /me                                            PATCH: name, units, date of birth, locale, time zone
POST                   /me/password                                   current + new; 5/min per account
GET    /units
GET    /categories
GET                    /ingredients                                   ?q= or ?ids=, and &lang=
GET    POST            /households
GET    PATCH  DELETE   /households/:householdId                       PATCH/DELETE: owner
GET    POST            /households/:householdId/members               POST: owner
GET    PATCH  DELETE   /households/:householdId/members/:userId       PATCH: owner; DELETE: owner or self
GET    POST   PUT      /households/:householdId/locations             PUT: the editor's whole list
PUT                    /households/:householdId/locations/order       full ordered id list
GET    PATCH  DELETE   /households/:householdId/locations/:locationId DELETE takes ?moveItemsTo=
GET    POST            /households/:householdId/items                 GET takes ?status=&locationId=
POST                   /households/:householdId/items/ingredients     tags untagged food and drink by their names
GET    PATCH  DELETE   /households/:householdId/items/:itemId
POST                   /households/:householdId/items/:itemId/sub-items              units, each in its own state
PATCH  DELETE          /households/:householdId/items/:itemId/sub-items/:subItemId   PATCH: dates, fill, status
GET    POST   PUT      /households/:householdId/shopping-lists        PUT: the editor's whole set
PATCH  DELETE          /households/:householdId/shopping-lists/:listId
POST                   /households/:householdId/shopping-lists/:listId/entries           itemIds, quantity
PATCH  DELETE          /households/:householdId/shopping-lists/:listId/entries/:entryId  quantity, checked
POST                   /households/:householdId/shopping-lists/:listId/put-away          entryIds
GET                    /households/:householdId/stores                the stores offered, and the lists bound to one
GET                    /households/:householdId/stores/:provider/products  ?q=; a store's catalog, searched; 60/min per account
PUT                    /households/:householdId/shopping-lists/:listId/store         provider, or null for none
GET                    /households/:householdId/shopping-lists/:listId/order-draft   the order form; 60/min per account
GET    POST            /households/:householdId/shopping-lists/:listId/orders        POST: sends an order; 10/min per account
GET                    /me/store-accounts                             the caller's accounts at stores that order into one
POST                   /me/store-accounts/:provider/sign-in           phone; the store texts a code; 5 per 10 min per account
POST                   /me/store-accounts/:provider/confirm           code; links the account; 10 per 10 min per account
DELETE                 /me/store-accounts/:provider                   forgets it
GET                    /households/:householdId/sync/:collection      ?updatedAt=&id=&limit=&subItems=
POST                   /households/:householdId/sync/:collection/push rows: items, entries only
GET                    /households/:householdId/export                an .xlsx backup
POST                   /households/:householdId/import/:source        multipart `file`; pantry-pal, kitchen-pal
GET                    /assistant                                     { enabled }: whether ANTHROPIC_API_KEY is set
POST                   /households/:householdId/assistant/interpret   text; proposes, writes nothing; 10/min per account
POST                   /households/:householdId/assistant/apply       the actions kept, in one transaction
GET                    /oauth/requests/:id                            a pending MCP authorization, for the consent page
POST                   /oauth/requests/:id/approve  .../deny          the user's answer: { redirectTo }
GET    DELETE          /me/connections  /me/connections/:id           the MCP address and connected apps; disconnect
GET                    /push                                          { publicKey }: null while push is off
GET    PUT             /push/devices                                  PUT: this browser's subscription and topics
DELETE                 /push/devices/:id                              one of the caller's devices
POST                   /push/test                                     to this session's devices; 5/min per account
GET                    /households/:householdId/recipes               own and recommendations, in the caller's language
POST                   /households/:householdId/recipes/import        url; 20/min per account
GET    DELETE          /households/:householdId/recipes/:recipeId     DELETE: the household's own only
PUT    DELETE          /households/:householdId/recipes/:recipeId/favourite   recommendations only
POST                   /households/:householdId/recipes/:recipeId/cook/preview  servings; writes nothing
POST                   /households/:householdId/recipes/:recipeId/cook          key, lines: once per key
GET                    /households/:householdId/cooking/staples       what the household always has
PUT    DELETE          /households/:householdId/cooking/staples/:ingredientId
GET                    /households/:householdId/cooking/candidates    ?ingredientId=: untagged items it may be
POST                   /households/:householdId/cooking/shopping      missing ingredients onto a list
POST                   /households/:householdId/cooking/cooks/:cookId/undo
```

Outside `/api/v1`, at the origin (`mountMcp`):

```
POST                   /mcp                                           MCP, Streamable HTTP, stateless; Bearer token
GET                    /.well-known/oauth-protected-resource/mcp      RFC 9728: which authorization server
GET                    /.well-known/oauth-authorization-server        RFC 8414: its endpoints
POST                   /register                                      RFC 7591 dynamic client registration
GET                    /authorize                                     records the request, redirects to /connect
POST                   /token  /revoke                                code (PKCE) or refresh token for tokens
GET    POST            /admin/units              GET PATCH DELETE /admin/units/:code
GET    POST            /admin/categories         GET PATCH DELETE /admin/categories/:code
GET    PUT             /admin/default-locations                       PUT: the whole list, with translations
GET    POST            /admin/recipes            GET PUT DELETE /admin/recipes/:recipeId  (recommendations)
POST                   /admin/recipes/catalogue                       sync the starter catalogue, as every boot does
POST                   /admin/recipes/relink                          match every recipe's ingredients again
PUT                    /admin/users/:email/password                   sets it, ends every session; no email
```

## Authentication and authorization

**Every route requires a user unless marked otherwise.** `AccessGuard` is
registered as `APP_GUARD`, so a new controller fails closed. `@Public()` opts
out (health, units); `@AdminOnly()` switches to the `x-admin-api-key` header,
which compares in constant time and answers 403 while `ADMIN_API_KEY` is unset.

**Identity is an access token**: a 15-minute HS256 JWT naming the user (`sub`)
and the session (`sid`), sent as `Authorization: Bearer`. `AccessGuard` extends
Passport's `AuthGuard('jwt')`; `JwtStrategy` checks the signature and expiry, and
`IdentityService.userFromClaims` loads the user into `request.user`. Passport
does not run for sockets, so the handshake calls
`IdentityService.verifyAccessToken`, which ends in the same lookup.

**Access and refresh tokens have separate secrets**, `JWT_ACCESS_SECRET` and
`JWT_REFRESH_SECRET`, so neither kind verifies as the other. `TokenSigner` passes
the secret and the algorithm on every sign and verify; `JwtModule` has no default
secret, so a call that names none fails rather than borrowing one. Passport's
strategy reads the access secret itself.

**A session is one `refresh_tokens` row** (`SessionsService`). Its refresh token is
a 30-day JWT naming the user, the session and a `jti` that changes at every
refresh; the row stores only the `jti`'s SHA-256. It is verified in
`SessionsService` rather than by a second Passport strategy, since rotation needs
the row lock anyway. `POST /auth/refresh` rotates the row in place and answers
with a new pair. A signed token whose `jti` the row no longer holds was spent
already, so it was copied: the session is revoked for both holders. Two
consequences for clients:

- Refreshes must be serialised. Two tabs refreshing with one token look exactly
  like theft, and sign the user out.
- A refresh response lost in transit leaves the client holding a spent token, so
  that client is signed out.

`POST /auth/sign-out` revokes the session only when given its current token, so a
stale copy signs nobody out. An access token already issued stays valid until it
expires; household membership is still checked per request, so a removed member
loses access at once.

Nothing deletes a session's row yet, so every sign-in leaves one behind for good.
Purging expired and revoked rows is a planned background job (see Background
jobs).

**Ending a session removes the push devices it registered** (`push_devices`,
which reference the session): signing out, a refresh token spent twice, and the
other sessions a password change or an admin reset ends. A device whose session
merely expires stays, but nothing is sent to it.

**Revoking a session closes its sockets.** A socket authenticates only at its
handshake and joins `session:<sid>`; `SessionsService` publishes
`session.revoked`, and the gateway disconnects that room. An access token that
merely expires does not disconnect anything.

**Passwords** are hashed with Argon2id (`@node-rs/argon2`: 19 MiB, 2 passes, 1
thread, OWASP's baseline). Sign-up refuses an email that has an account, a
passwordless one included: setting a password on it would hand the account to
whoever typed the email first. Sign-in answers the same 401 for an unknown email
and a wrong password, though sign-up's 409 reveals whether an email has an
account anyway.

**A new account starts in the client's language.** Sign-up and dev sign-in take
an optional `locale`, the language the client was showing; omitted, the column's
default applies. Without it, a client in another language would reload into
English the moment the account exists. Dev sign-in applies it only when it
creates the account: an existing account keeps its own.

**`PATCH /me` changes the caller's own settings**: `displayName`, `unitSystem`,
`birthDate`, `locale` and `timezone`, each left alone when absent. The time zone
is an IANA name the frontend sends from the browser whenever it differs; it is
where "today" is for the user — the morning expiry notification, the assistant's
and MCP's dates. Until a client sends one it is `UTC`.

- **The date of birth is private.** `GET /me` returns it, but member lists never
  select it. `null` removes it, and the DTO takes dates from `MIN_BIRTH_DATE`
  (1900) up to today anywhere on Earth, so up to a day ahead of UTC.
- **A new name is broadcast.** Members see each other by name, so the service
  publishes `member.updated` to each of the caller's households, in the
  transaction that saves it. Nothing else a user sets is broadcast.

**Changing a password** (`POST /me/password`) takes the current password and a
new one. Every other session of the account is revoked, closing its sockets, and
the caller's own session stays signed in. Nothing sends email: a forgotten
password is reset by an administrator (below).

- **A wrong current password is 403, never 401**: clients take a 401 to mean the
  access token expired.
- **It needs the caller's session.** `JwtStrategy` puts the access token's `sid` on
  the request (`@CurrentSessionId()`), kept off `request.user`, which `GET /me`
  returns. The development header has no session and gets a 403, and so does an
  account without a password.
- **Argon2 runs outside the transaction.** Inside it, the user row is locked, and
  the change goes ahead only if the stored hash is still the one just verified
  (409 otherwise) and the caller's session is still live (401 otherwise). Of two
  concurrent changes, one wins.

**An administrator can reset any password**:
`PUT /admin/users/:email/password` with `{ password }` and the `x-admin-api-key`
header. It sets the password and ends every session of the user, closing their
sockets.

- **Nothing is emailed.** The administrator hands the password over, and the user
  can replace it with `POST /me/password` once signed in.
- **Passwordless accounts** made by the development sign-in get a password this
  way.
- **The email** is matched like at sign-up (trimmed, lowercased) and may be
  percent-encoded: 400 if it is not an email, 404 if nobody has it.
- **No current password and no rate limit**: the API key is the proof, as for
  every admin route.
- **It locks the user row**, so a change the user makes at the same moment either
  finishes first or finds the new hash and answers 409.
- **Each reset is logged** with the user's id.

**Rate limits** come from `@nestjs/throttler`, in memory and per process, and only
the auth controller, the password change, the assistant's interpreting, the test
notification and the routes that reach an online store use its guard
(`rate-limits.ts`).
Each route has its own budget: per client address, 10 requests a minute for
sign-up, sign-in and dev sign-in and 30 for refresh and sign-out; per account, 5
password changes, so a copied access token gains nothing from many addresses.
Behind a reverse proxy, set `TRUST_PROXY`, or every client looks like the proxy
and all share one budget. Unset, `X-Forwarded-For` is ignored, so it cannot be
spoofed to get a fresh budget.

**Development sign-in.** With `DEV_AUTH=true`, `POST /auth/dev-sign-in` gives any
email a normal session, creating the account on first use; without it, the route
answers with a 404. It is the only way into the seeded accounts, which have no
password until an administrator sets one. Configuration refuses to boot with
`DEV_AUTH=true` under `NODE_ENV=production`.

**Household scope.** Every route with `:householdId` goes through
`HouseholdAccessGuard`, which resolves the caller's membership (404, not 403,
for non-members, so ids cannot be probed) and enforces `@RequireHouseholdRole`.
Household-scoped service methods take a `Membership`, never a bare household id,
so they cannot be reached without the check. Owners manage the household and its
members; any member manages locations and items.

**Every household has a fallback location**, "Other", created with it among
the default storage spaces. Deleting a location — `DELETE ...?moveItemsTo=` or a
`removed` entry of the editor's `PUT` — moves its active items to `moveItemsTo`,
or to the fallback when that is omitted. The fallback itself can be reordered and
re-iconed but never renamed or deleted (409); the database backs the delete rule
with `locations_fallback_not_deleted`.

## Items and their units

An item is things of one kind in one place; each of them — a carton, a tube — is
a unit, a `sub_items` row with its own dates, fill level and status. Every item
the API serves carries its active units (`PantryItem.subItems`, oldest first).
Its `quantity` is how many, and its dates are the lead unit's: the active one
that expires first.

- **Whole-item writes keep units in step**, as before units had rows. A higher
  quantity — a PATCH, putting the shopping away — adds fresh units: unopened,
  full, with the newest unit's printed date and period after opening. A lower one
  uses up the units that should go first: opened ones, then the soonest to
  expire. Dates in a PATCH go on every unit on the shelf.
- **Units one at a time** go through `ItemsService.changeSubItems`: units added,
  under the client's ids when it names them; changed — dates, `fillPercent`, and
  `status` to use one up (`consumed`), throw one out (`discarded`) or put it
  back; and deleted as mistakes. All under the item's lock, each recorded as an
  event naming its unit (`item_events.sub_item_id`), the item announced once. The
  REST routes and the sync push both call it.
  - A unit below full has been opened (400 otherwise, mirroring
    `sub_items_fill_needs_opened`), and clearing `openedAt` fills it back up.
  - An item holds at most `MAX_ITEM_QUANTITY` units on the shelf (400).
  - An item keeps at least one unit, whatever its status: deleting its last is a 409. Delete the item instead.
  - The last unit on the shelf used up, thrown out or deleted runs the item out,
    onto its default list, as a whole-item write does.
- **Using up or throwing out an item as a whole** is still the item's status. Its
  units stay as they were, so restoring it brings them back.
- **An item may name an ingredient** (`ingredientId`), checked to exist on create
  and on a patch that changes it (400 otherwise); `null` clears it. Ingredients
  are never deleted, so no lock is taken.
- **Food and drink created without one takes the one its name says it is**
  (`IngredientNameIndex.matchItemName`): on create, the offline mirror's push
  included, and in imports and the assistants' new items. A patch never
  guesses: `null` stays `null`. `POST .../items/ingredients` does the same for
  the household's active untagged food and drink, one patch each, so history
  and broadcasts hold. Only a stored name equal to the item's name, or to a run
  of its words, or one whose every word starts with their stems counts — never
  one merely alike — tried longest run first, then from the left, so `Молоко
Простоквашино 2,5%` is milk and `Vanilla ice cream` ice cream, not vanilla.
  The names (about 30,000) are held in memory and read again every ten minutes,
  since ingredients are imported from a shell.
- **Creating an item with its units** (`CreatePantryItemDto.subItems`) gives each
  its own state and, optionally, the client's id. `quantity` must be how many
  there are, and the item's own dates are left out.

## Ingredients

`GET /ingredients?q=молоко&lang=uk` searches every stored name, any language,
best first (`INGREDIENT_SEARCH_LIMIT`); `?ids=en:milk,en:egg&lang=uk` names the
ingredients items hold, in the order asked, leaving out unknown ids. Each comes
with the category its items most likely belong in, or `null`. Exactly one
of `q` and `ids` (400 otherwise). Names come in `lang`, a language of
`SUPPORTED_LOCALES` without its region, else English. The language is a
parameter rather than the account's, so an answer never depends on who asked.
Signed in, unlike units and categories, since a search costs more than a list.
Nothing writes ingredients through the API: they are imported, see
`packages/db/CLAUDE.md`.

## Shopping lists

A list names items rather than copying them: an entry is an item, how many to
buy, and whether it is ticked off. Any member manages lists and entries.

- **Every household starts with a list**, "My shopping list", which
  `HouseholdsService.create` creates with it. The name follows the creator's
  language (`defaultShoppingListName` in shared): the exact tag, then its
  language, then English.
  - From then on it is an ordinary list, renamed, archived or deleted like any
    other, so a household can end up with none.
  - Creating a household announces the creator as a member first, which moves
    their open sockets into its room, and then the list.
- **Running out puts an item on its default list** (`items.default_shopping_list_id`),
  in the same transaction. `ItemsService.update` adds one of it when a patch takes
  it from in stock (active, quantity above 0) to not: consumed, discarded, or down
  to 0. An item already on the list stays as it is. Deleting an item is a
  correction, and takes it off every list instead. A sync push skips this: the
  offline mirror applies the same rule itself (see Offline sync).
- **"I used it already"** sends `status` and `defaultShoppingListId` in one patch,
  so a list picked while using an item up becomes its default, atomically.
- **Adding** (`POST .../entries`) skips items already on the list and answers with
  the entries it created. One unknown item fails the whole request (404).
- **Putting the shopping away** (`POST .../put-away`, the frontend's "Bought"
  button) restocks each named entry's item (`ItemsService.restock`) and deletes
  the entries, all or nothing.
  - An item in stock gains the quantity, up to `MAX_ITEM_QUANTITY` — and never
    loses any: one filled past the limit before it was lowered keeps what it has.
  - One that ran out starts over as a new batch: active, just the bought quantity,
    dates cleared, in its own location, or in the fallback if that was deleted.
  - An entry not on the list, or no longer ticked off, is a 409: the client acted
    on a stale list.
- **The editor saves with one `PUT`**, like the locations editor: additions, renames,
  archiving, deletions and order, announced as one `ShoppingListsUpserted` set.
  The set must name every list, archived ones included (409 otherwise), and renames
  go through placeholders so swapped names do not collide mid-statement.
- **Deleting a list** clears it from the items that have it as their default, each
  recorded in the item's history and announced, then deletes it with its entries.
- **An archived list is frozen.**
  - Every entry write to it is a 409.
  - It cannot become an item's default (400).
  - Items that run out skip it but keep it as their default, so restoring the
    list brings everything back as it was.
  - It can still be renamed, restored or deleted.
- **Broadcasts carry the items with the entries** (`ShoppingListEntriesUpserted`): an
  item used up is off the shelf, so it is not among the active items a client holds.
  The socket snapshot includes the lists, their entries and those items.
- **Locks follow one order** — household, items, lists, entries — in both
  `ItemsService` and `ShoppingListsService`, so the two cannot deadlock on each
  other. A deadlock that happens anyway (`40P01`) is rolled back whole and
  translated to a 409, so the request can simply be sent again.

## Offline sync

The frontend keeps an offline mirror of a household (RxDB, in
`apps/frontend/src/offline`). It pulls `items`, `locations`, `shopping-lists` and `shopping-list-entries`
(`SYNC_COLLECTION`), and pushes its own changes to items and entries only
(`SYNC_PUSH_COLLECTIONS`): the everyday actions touch nothing else, and the
space and list editors stay online.

- **A page of changes after a checkpoint**, oldest first: `?updatedAt=&id=` names
  the last document of the previous page (both or neither, 400 otherwise), and
  `?limit=` caps the page (200 by default, 500 at most). A client pulls again
  from the checkpoint it gets back until a page comes back short; an empty page
  hands its own checkpoint back.
- **Deleted rows are sent**, with `_deleted: true` beside the usual wire shape:
  that is how a client that was away learns what to drop. Items of every status
  are sent, since a used-up item can still be on a shopping list.
- **The checkpoint's `updatedAt` is the database's text, to the microsecond.**
  Pass it back untouched: a value round-tripped through a JS `Date` loses its
  microseconds and sits before its own row.
- **Items come with their ingredient only when asked** (`?ingredients=true`), for
  the same reason as units below: a mirror made before ingredients has a schema
  without the field, which refuses a document that has one (RxDB's dev-mode
  validation; production stores it unchecked). A push is answered in the shape
  it came in, `ingredientId` only if the pushed item had it
  (`toMirroredItem`, `MirrorShape`), since newer apps still drain older mirrors.
- **Items come with their units only when asked** (`?subItems=true`). A mirror
  made before units existed leaves it out and gets items as they were: its
  conflict handler compares fields by identity, so an array would read as a
  change every time, and every item it held would stop taking pulls.
- **Reads only.** One query per call, no transaction: a row written during a
  pull is in this page or, with a later `updated_at`, the next. Writes keep
  going through the domain services, the push's included, so the mirror never
  bypasses their rules.
- **Units and categories are not synced**: the same for every household and
  about never changed, so the frontend keeps reading them over REST.
- **A push goes through the domain services** (`SyncPushService`), row by row,
  oldest first: the same DTOs, locks, history and broadcasts as a REST write.
  Two things are left to the client, which did them already:
  - An item that runs out is not put on its default list
    (`ItemsService.update(..., { listWhenRunOut: false })`): the mirror added
    that entry itself and pushes it next, so the server adding one too would make
    a duplicate.
  - `isEdible` is dropped wherever a category other than the default one decides
    it — on a create, and on a patch that changes the category — since the
    client's copy is a guess. Sent alone against such a category, it is refused.
  - A row without an assumed state is a create, made under the client's id
    (`CreatePantryItemDto.id`, `ShoppingListsService.addEntry`). A replay of a
    create that already landed passes; an entry for an item already on the list
    comes back as a tombstone, dropping the client's duplicate quietly.
  - Otherwise the row applies only if the assumed `updatedAt` is still the
    server's, as the fields that differ between the two states. A stale base
    comes back in `conflicts` with the server's version, for the client's
    conflict handler to merge and push again.
  - **An item sent with its units** is worked out unit by unit, by id: units only
    in the new state were added, units only in the assumed one deleted, units in
    both changed where their fields differ. The quantity and dates follow from the
    units, so they are not read from such a push. The item's own fields and its
    units apply in one transaction (`ItemsService.applyChanges`). An item sent
    without units — by a mirror made before them — has its quantity and dates
    applied to the item as a whole, as before. The answer comes in the shape the
    push was sent in.
  - **An item made offline is created as it was made, then changed as it was
    changed since**, in one transaction (`ItemsService.createAndApply`): units
    used up or thrown out before it was ever sent are recorded as such, an item
    used up offline arrives used up, and one an old mirror stepped down to 0 is
    made with one unit, then stepped down. A replayed create is recognised by its
    fields, and by its units when it has them.
  - A 4xx from the services (invalid, archived list) comes back in `conflicts`
    as the server's version — a tombstone for a refused create — and in
    `refused` with the message, so the client can say why rather than retry.
    Anything else fails the push, which the client sends again later.
  - The answer is 200 whatever became of each row.

## Backups and imports

The frontend's Data sheet (`src/data/`): any member exports the household or
imports a file into it. Files are .xlsx, read and written with **exceljs**.

**The export is a backup** (`GET .../export`): storage spaces, the active items
and their active units, in the sheets `backup-format.ts` describes — `Pantry Pal`
(format and version), `Storage spaces`, `Items`, `Units` — under English
headers, which are the format. Categories and units are codes, and an ingredient its id
(`Ingredient`; a backup made before ingredients has no such column). It is read in one
`repeatable read` snapshot, so no unit names an item the file lacks, and it is
sent `no-store`; the frontend's service worker keeps it out of its read cache
too.

**An import** (`POST .../import/:source`, the file in the multipart field `file`)
never replaces anything: what the file holds joins what the household has, in
one transaction (`ImportService`).

- **Parsers first, outside the transaction.** Each source turns the workbook into
  an `ImportPlan` (`pantry-pal-backup.ts`, `kitchen-pal.ts`); a file that cannot be
  read fails before anything is written. A row that cannot be read is left out
  and listed in the answer with a reason (`IMPORT_SKIP_REASON`); a file that
  cannot be read at all is a 400 whose `code` names why (`IMPORT_ERROR`).
- **Storage spaces** match the household's own by id, then by name, then by any
  name of the default space they were copied from, so KitchenPal's "Fridge" finds
  "Холодильник" and "Other" finds the fallback. Anything else is created, named as
  the file has it — or, for a default the household deleted, in the member's
  language — until `MAX_LOCATIONS_PER_HOUSEHOLD`, and the fallback takes the rest.
  Creating them takes the household lock, as the locations service does.
- **Items** match by id (a backup of this household), a deleted one coming back
  (`ItemsRepository.undelete`, recorded as `restored`); else an active item of the
  same name in the same space takes the file's units; else one is created. Rows of
  one file that share a name and a space land in one item, so the summary counts
  the household's items, not rows.
- **A new item takes the file's ingredient** if the server has it, and leaves it
  out otherwise; an item matched or restored keeps its own. KitchenPal names none.
- **Units keep their own state** — expiry, opened date, fill — through
  `ItemsRepository.createWithUnits` and `addUnits`. A partly used unit without an
  opened date takes the day of the import, as `sub_items_fill_needs_opened`
  requires. A unit whose id the household holds already is skipped, so importing
  a backup into the household it came from a second time adds nothing; into
  another household it adds everything again. Units past `MAX_ITEM_QUANTITY` are
  left out and reported (`capped`).
- **KitchenPal** exports one sheet, a row per thing on a shelf. `Quantity_metric`
  is what is left of all the pieces together, so the size recorded is one full
  piece's: a whisky at 20% holding 150 ml is a 750 ml bottle. The open piece
  becomes a unit at that fill, the rest full ones. Its categories map to ours
  (`CATEGORIES` in `kitchen-pal.ts`), the rest land in `other`; brand, store,
  price and barcode go into the notes. Photos are not imported.
- **Announced as usual**: `location.created`, `item.created` and `item.updated`
  per write, so clients, the offline mirror's pulls included, need nothing new.
  Every item written records an event whose payload names the source.
- **Limits**: 2 MB per file (`MAX_IMPORT_FILE_BYTES`, a 413 from multer),
  `MAX_IMPORT_ROWS` rows per sheet, and a zip whose central directory claims more
  than 64 MB or 1000 parts is refused before exceljs unpacks it (`workbook.ts`). A
  directory that lies about its sizes is bounded by the upload limit alone.
- **exceljs pulls in `uuid@8`**, which `pnpm audit` flags (bounds check in v3, v5
  and v6 with a buffer). exceljs only calls `v4()`, so it is not reachable.

## Recipes

A recipe is **Cooklang text** (https://cooklang.org), stored as written, beside
the JSON the server parses from it (`RecipeDocument` in shared). Clients never
parse: they read the document. `recipes.source` is the truth and `document` is
derived, rewritten whenever the text is.

- **Two kinds in one table.** A row with a `household_id` is the household's own,
  imported by a member; one without is a **recommendation**, written through
  `/admin/recipes` and seen by every household. A household's favourites are its
  own recipes plus the recommendations it saved (`recipe_favourites`).
- **Translations are other texts of the same recipe** (`recipe_translations`):
  a reader gets the text for their exact tag, then their language, then the
  original (`locale` names its language). The admin API writes them with the
  original; a translation keyed by the original's own locale is refused.
- **Parsing** (`cooklang.ts`) uses `@cooklang/cooklang`, cooklang-rs built to
  WASM, **pinned to 0.18.7**: 0.19.0 was published without its WASM files. Node
  imports the `.wasm` module natively, behind an experimental warning at boot.
  Its unit table is switched off (`load_units`), so `500%г` stays as written;
  it then reports every timer unit as unknown, harmlessly, and recipes write
  them in English (`~{20%min}`), which the frontend's catalog names. The title
  comes from the text's `title` metadata, which is required (400).
- **An ingredient's list name and its words in a step can differ**:
  `@пшеничная мука|муку{250%г}` lists "пшеничная мука", which is what links,
  and reads "муку" in the sentence (`RecipeIngredient.alias`, document version 3).
- **The starter catalogue** (`recipe-catalogue.ts`): `catalogue/<slug>/en.cook`,
  the original, and `ru`, `uk`, `de`, `fr`, `es` beside it as translations —
  recipes written for this app, so their licence is the project's. Nest copies
  the files into `dist` (`nest-cli.json` `assets`). Every boot writes them as
  recommendations by slug (`recipes.slug`) once the ingredients are imported:
  new ones created, changed ones (or ones parsed by an older document version)
  written anew, the rest left alone; nothing is deleted. It runs beside the boot,
  never in front of it, and logs what it did; `POST /admin/recipes/catalogue`
  runs it on demand. `recipe-catalogue.spec.ts` checks that every recipe is in
  every language with the same ingredients and amounts. Write the list name as
  sold, in the nominative, and check that it links in all six languages to the
  same entry.
- **Importing a page** (`POST .../recipes/import`):
  - **Fetching is guarded** (`page-fetcher.ts`): http(s) on the web's ports only,
    no credentials, and every address the host resolves to must be public —
    checked in the socket's `lookup`, so a DNS answer cannot change between
    check and connect, and again on every redirect (at most 5). 15 s and 5 MB
    decompressed at most. The charset comes from the header or a `<meta>`, so
    windows-1251 pages read right.
  - **The recipe is the site's own markup** (`page-recipe.ts`): schema.org
    `Recipe` as JSON-LD, else as microdata (`itemprop`, as Povarenok has it). No
    model reads the page. A page without either is a 400 `no-recipe`.
  - **To Cooklang** (`page-to-cooklang.ts`): the ingredient lines are parsed by
    pattern (`500 г картофеля`, `Картофель — 500 г`, `Соль — по вкусу`, notes in
    brackets) into one first step that only lists them; the steps follow as
    written, escaped. Moving each ingredient into its step would mean matching
    words across grammatical cases. The frontend hides that step, as the list
    shows it.
  - **A page imported before** answers with that copy (unique
    `(household_id, source_url)`), so the answer is 200 either way. No
    transaction: the fetch takes seconds and the write is one row.
  - Refusals carry a `code` (`RECIPE_IMPORT_ERROR`): `blocked-url`,
    `unreachable`, `not-a-page`, `no-recipe` (400) and `too-many` (409, past
    `MAX_RECIPES_PER_HOUSEHOLD`).
  - **Sites behind bot protection may refuse it.** In testing, eda.ru and
    Povarenok imported; bbcgoodfood, simplyrecipes, chefkoch and marmiton
    answered 403 to the server whatever its User-Agent, though curl from another
    network got bbcgoodfood. Bot protection judges the client and its network, so
    results may differ from the production host.
- **Ingredients are matched when a text is written** (`ingredient-linker.ts`,
  `IngredientsRepository.resolveName`): each ingredient's name, in the text's
  language, to one row of `ingredients`, stored as `ingredientId` in the
  document. A name equal to a stored one wins; else one whose words start with
  its stems (endings cut, so `яйца` finds `яйцо` and `сливочным маслом`
  `сливочное масло`); else one alike by trigrams (≥ 0.55). Failing all three,
  the first word goes (`свежая спаржа` → `спаржа`) and it tries again. Among
  equals the text's language wins, then English, then the more general entry
  (`молоко` is milk, not grade A milk). `null` where nothing matched. The first
  two steps are answered from `IngredientNameIndex` in memory, so only names
  that need trigrams reach the database: relinking the catalogue takes a second.
- **Reads compare with what the household has** (`RecipesRepository.availability`):
  - its active items with a unit on the shelf, by `ingredient_id`, widened to
    every ingredient above them, so whole milk satisfies milk and cheddar cheese;
  - its staples, widened both ways, so a staple of salt covers sea salt;
  - and, loosely, every ingredient below an item's: "flour" at home stands for
    the wheat flour a recipe asks for. Such an ingredient counts as at home but
    is marked `similar`, so the page can say so.

  A summary carries `inStockCount`, a recipe `inStock`, `staple` and `similar`
  per ingredient. An item without an ingredient counts for nothing.

- **`POST /admin/recipes/relink`** parses and matches every text again,
  households' own included, without moving `updated_at`. Run it after
  `pnpm db:ingredients`, since texts saved before then matched nothing, and
  after raising `RECIPE_DOCUMENT_VERSION`.
- **Announced as `recipes.changed`**, naming only the household: members may
  read different languages, so clients fetch the list again. Stock changes are
  not announced as recipe changes: the counts are as of the last fetch.

## Cooking

Beside the recipes, for cooking from what is at home (`cooking.service.ts`,
`cook-plan.ts`). No model is involved.

- **Staples** (`household_staples`): ingredients the household always counts as
  at home — salt, pepper, oil — whatever its items say. Setting or dropping one
  announces `recipes.changed`.
- **"I have it"** (`GET .../cooking/candidates`): the household's untagged food
  and drink on the shelves that may be a missing ingredient. First those whose
  name says they are it or one under it (gouda for cheese), offered with that
  more precise ingredient; then those whose name shares a word with any of its
  names. The client tags the one chosen, as any item edit, through the mirror.
- **"Buy"** (`POST .../cooking/shopping`): missing ingredients onto `listId`, or
  the first list in use, through `ChangesService.apply`, as the assistants put
  things on lists. Each goes on as the item the household had for it last,
  whatever became of it (a more general one if none); one it never had is made
  as a thing to buy, tagged with the ingredient, named in the reader's language
  (the taxonomy's name, else the recipe's), filed where the household keeps that
  category. Items on the list already are not counted as added.
- **"Cooked", previewed** (`POST .../recipes/:recipeId/cook/preview`): each
  listed ingredient of the served text, for the servings asked (`servingsOf`
  reads the recipe's own), measured against the units of the item that holds
  it — the ingredient or one under it, else one more general; the right kind of
  size, opened and soonest to go first.
  - Amounts become grams, millilitres or pieces (`recipeMeasure`): metric units
    and their spellings in the app's languages, a spoon as 15 or 5 ml, a cup or
    стакан as 250 ml, a bare number as pieces. A pinch, a clove or "to taste" is
    not measured (`no-amount`).
  - An item holds its size per unit, through `units.factor` (`1 bottle × 1 l` is
    1000 ml a unit), or a piece a unit without one. A mass against a volume is
    `other-measure`; an amount against an item without a size `no-size`.
  - Units go in `consumeOrder`, opened first: what would leave under one percent
    uses a unit up, and a change under one percent is `negligible`. Two lines
    drawing on one carton add up. Not enough at home takes all of it, `short`.
- **"Cooked", applied** (`POST .../recipes/:recipeId/cook`): the lines the user
  kept, each unit with the fill the preview saw and the fill after, under a
  `key` the client chose for this confirmation. In one transaction: a key used
  before is refused (409 `already-applied`), and so is a unit that no longer
  holds what the preview saw (409 `stale`); the units change through
  `ItemsService.changeSubItems`, opened today if they were not, used up at 0,
  so an item's last unit runs it out onto its default list as usual. The cook is
  recorded (`recipe_cooks`) with each unit's state before and after; the key is
  its primary key, so two confirmations racing each other apply once.
- **Undo** (`POST .../cooking/cooks/:cookId/undo`): every unit still exactly as
  the cook left it goes back to its state before; one changed since stays, and
  is counted as skipped. Once (409 `already-undone`).
- The assistants' `apply_changes` and Apply have no such key yet: a repeated
  `use-up` of N units uses N more.

## Request flow

```
HTTP  → Controller ─┐                                          ┌→ household room
                    ├→ Service ──→ ChangeFeed.publish() ──commit──→ PantryGateway
WS    → Gateway ────┘   (@Transactional)                       └→ user room
```

Both transports write through the same services, which publish a
`DomainChange` onto `ChangeFeed`. `PantryGateway` holds the single subscription
and does all broadcasting.

**Never emit socket events from a service or controller.** Publish a change; the
gateway fans it out. This keeps HTTP and WebSocket writes consistent and avoids
circular DI between gateway and services.

**Publishing inside a transaction is safe and expected.** `ChangeFeed.publish()`
defers through `runOnCommit()` from `@pantry-pal/db`, so a rolled-back write
announces nothing, and a released NESTED savepoint's changes wait for the outer
commit.

### Rooms

Each socket joins `user:<id>` and `household:<id>` for every membership at
connect time. Broadcasts go to the household room. `member.added` moves the
user's sockets into the room before emitting (so the new member hears it);
`member.removed` and `household.deleted` emit first, then move sockets out.
Joining a room only grants receiving: socket commands resolve membership per
call, exactly as HTTP does.

The gateway's subscriber catches its own errors. RxJS rethrows a subscriber's
error asynchronously, which would crash the process.

## Concurrency

Row locks, not isolation levels, keep multi-row invariants:

- Membership changes lock the household row (`FOR NO KEY UPDATE`, which does
  not block inserts referencing the household), then re-check the caller's
  role and the owner count under the lock. A household always keeps an owner.
- Location create, reorder, upsert and delete take the same household lock.
- The upsert (`PUT .../locations`, the frontend's locations editor) applies
  renames, additions, deletions and order in one transaction and broadcasts one
  `LocationsUpserted` list. `locations` plus `removed` must name every active
  location: a missing one is a 409, meaning the client edited a stale list.
  Renames go through a placeholder first (`LocationsRepository.updateMany`),
  because the unique name index cannot be deferred and swapped names would
  collide mid-statement.
- Filing an item under a location share-locks it; deleting a location locks it
  exclusively. The delete therefore waits for in-flight item writes, and an item
  can never be filed under a location deleted a moment earlier.
- An item update locks the item, so the before/after it records is exact.

## Validation and error handling

The global `ValidationPipe` in `main.ts` applies to **every execution context**,
WebSocket handlers included. Consequences:

- Do **not** add a second validation pipe to `@MessageBody()` — the global one
  already ran, and a param-level pipe never gets the chance.
- The global pipe raises `BadRequestException`, which the WebSocket layer
  reports to clients as a bare "Internal server error". `WsExceptionFilter`
  (applied via `@UseFilters` on the gateway) re-wraps HTTP exceptions as
  `WsException` so validation details survive. Keep it on any new gateway.

**Postgres errors** are translated by `translateDatabaseError()`: unique and
foreign-key violations become 409, check/not-null/invalid-input become 400,
anything else stays a 500. `DatabaseExceptionFilter` applies it to HTTP as an
`APP_FILTER`. **Global filters do not run for gateways in Nest 12**, so
`WsExceptionFilter` calls the same function itself. Services still check the
common cases up front (unknown unit or category, a quantity unit that is not a
count unit, a unit's kind changing while in use, an `isEdible` its category
contradicts, foreign location, size pair) for precise messages; the translation
is the safety net for races.

DTOs come from `@pantry-pal/shared/dto` and must be imported **as values** in
controllers and gateways — Nest reads the runtime class from parameter metadata.

## Categories and `isEdible`

Categories are global reference data like units: public `GET /categories`,
written through `/admin/categories`. `code` is immutable; `other`
(`DEFAULT_CATEGORY`) cannot be deleted, and nor can a category any item or
product references, deleted and past items included.

An item's `isEdible` is its category's, resolved by `ItemsService` on every
create and on any update that sends a category or a value — except in `other`,
where the item sets its own and omitting it keeps what it had (a new item starts
from `other`'s flag). A value that contradicts any other category is a 400, not
silently replaced. Item writes share-lock the category row.

Changing a category's `isEdible` rewrites its items in every household in the
same transaction (the share lock makes it wait for in-flight item writes), except
for `other`, whose items keep theirs. Like other reference-data changes it is
not broadcast; `updated_at` moves, so clients see it on their next refetch.

## Default storage spaces

A new household copies the rows of `default_locations`, in order, with the
fallback among them. Each copy is named in the creator's language
(`users.locale`) from `default_location_translations`: the exact tag (`fr-CA`),
then its language (`fr`), then the default's English `name`. The copies are the
household's own from then on: changing the defaults, or the creator's language,
never renames them.

`/admin/default-locations` reads the list and replaces it whole
(`DefaultLocationsService.replace`, one transaction), since the order and the one
fallback belong to the list rather than to a row. `ReplaceDefaultLocationsDto`
refuses a repeated code, a name repeated ignoring case, anything but exactly one
fallback, a translation key that is not a supported locale or its language, and
two spaces sharing a name in any supported locale, since a household's names
are unique ignoring case. Changes are not broadcast: no client shows the
defaults.

There is no `/admin/settings` any more. `default-locations` was its only key,
and migration `0005_default_locations` dropped the `app_settings` table with it.

## Socket.IO configuration

Socket.IO does its own CORS handling and **ignores `app.enableCors()`**. Origins
are applied in `PantryIoAdapter`, registered via `app.useWebSocketAdapter()`.
The `@WebSocketGateway()` decorator sets only the namespace, because decorator
options are evaluated at import time — before `ConfigModule` has loaded `.env`.

Browsers cannot set headers on a WebSocket, so the handshake carries the access
token in `auth.token` (`ACCESS_TOKEN_HANDSHAKE_KEY`); `Authorization: Bearer` is
accepted too, for non-browser clients. A refused handshake reaches the client as
`connect_error`, with the 401 body in `data`: refresh the token and connect again.

## Express 5

Nest 12 runs on Express 5, whose `query parser` default changed from `extended`
to `simple`, silently breaking `?tags[]=a&tags[]=b` and `?filter[name]=x`.
`main.ts` restores it with `app.set('query parser', 'extended')` — leave it in.

The app is typed as `NestExpressApplication` so `app.set()` is available.

## Configuration

`config/configuration.ts` is the only place that reads `process.env`; everything
else goes through `ConfigService`. It throws at boot on dangerous or invalid
settings rather than failing later. `ConfigModule` loads `.env.local` ahead of
`.env`. See `.env.example` for the supported variables.

`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` must each be at least 32 bytes,
must differ, and are required in production. Unset in development, the process
generates its own, which lasts until it restarts: a generated access secret only
makes clients refresh, but a generated refresh secret ends every session, so set
that one wherever restarts are frequent. `TRUST_PROXY` is passed to Express's
`trust proxy` as written: `true`, a hop count, or addresses such as `loopback`.

On boot, `DatabaseModule` seeds `units` and `categories` **only into an empty
table** — seeding every time would resurrect rows an admin deleted. Migration
`0002_categories` inserts the categories itself; the boot seed covers `db:push`.
That first query doubles as the connectivity check.

## Background jobs

Background work runs on **pg-boss** (`src/jobs/`): a job queue that lives in
PostgreSQL, in its own `pgboss` schema, so it adds no Redis or other service.
The first jobs are push notifications' (see Push notifications).

- **It belongs in this package**, never in `@pantry-pal/db`, which may depend on
  `drizzle-orm` and `pg` only.
- **pg-boss 12 is ESM-only.** It reaches this CommonJS build through
  `require(esm)`, like NestJS 12, and needs Node 22.12 and PostgreSQL 13 or newer.
  Check the minimum release age in `pnpm-workspace.yaml` when upgrading it.
- **`JobsService.every(name, cron, run)`** creates a queue (`stately`: one run
  queued and one active at most, so a slow run is never doubled), schedules it in
  UTC and works it. A tick missed while the server was down is skipped, a run
  that throws is logged and left to the next tick, and completed runs are kept a
  day. Ticks run once across every instance.
- **pg-boss starts with the first job registered**, not with the app, over its
  own pool of two connections to `database.url`. A server with nothing to run —
  push off — never installs its schema.
- **Work that a write calls for is written in the write's transaction**, so a
  rolled-back write leaves nothing behind: the promise `ChangeFeed` keeps with
  `runOnCommit`. Push does it with an outbox table that a job drains. pg-boss
  can also create jobs in an existing transaction (`fromDrizzle`), should a job
  ever need to be enqueued per write.
- **Planned: purge `refresh_tokens`.** Every sign-in adds a row and nothing
  deletes expired or revoked ones. A daily cron schedule is enough.

## Push notifications

The app tells members' devices what they would want to hear while it is
closed, over Web Push: no Firebase project or app store, just the push service
each browser trusts. Designed on 2026-10-12; `src/push/`. Each switch is a
topic (`PUSH_TOPIC`), set per device:

| Topic         | Sent when                                                                    | To                                    |
| ------------- | ---------------------------------------------------------------------------- | ------------------------------------- |
| `expiry`      | Once a day from 09:00 in the user's time zone: units whose last day is today | the user's devices, one per household |
| `list-added`  | Another member put things on a list, items that ran out included             | the household's other members         |
| `list-bought` | Another member put the shopping away                                         | the household's other members         |
| `members`     | Someone was added to the household                                           | the other members, and the one added  |

- **Devices** (`push_devices`) are browsers, one row per push endpoint, under
  the session that registered them (`PUT /push/devices`, which also replaces a
  device's topics). Ending the session removes them (Authentication); a session
  past its expiry is sent nothing. A browser registering under another account
  takes its row over. `POST /push/test` sends to the caller's session's devices
  whatever their topics, and answers how many the push service took.
- **Endpoints must be a known push service's** (`PUSH_SERVICE_HOSTS`: Google's,
  Mozilla's, Apple's and Microsoft's, on https's own port), since the server
  posts to that URL: any other would let a client aim it at an address of its
  choosing. Endpoints are never logged: whoever holds one can send to that
  device.
- **Activity goes through an outbox.** `ShoppingListsService` (adding, the
  offline mirror's entries, putting away), `ItemsService` (running out onto the
  default list) and `MembersService` (adding a member) call `PushActivity`,
  which writes `push_outbox` rows in their own transaction, so a rolled-back write
  announces nothing. With push off it writes nothing.
- **A member's activity goes out once they pause.** `PushNotifier`'s
  `push-activity` job runs every minute and claims each group — one member, one
  topic, one list — whose last row is 90 seconds old, or whose first is five
  minutes old, deleting its rows in the same statement. So ten things put on a
  list in a row, or an offline device's backlog, are one notification. Items
  taken off the list again meanwhile are left out, and so is everyone who joined
  the household after the group began: they were not there for it.
- **Expiry is claimed per device per day.** The `push-expiry` job runs every five
  minutes and claims, in one `UPDATE`, the devices that want it whose owner's
  clock reads between 09:00 and 12:00 and that have not had today's
  (`expiry_notified_on`), then sends each one per household with units whose
  `effective_expires_at` is today. A day the server misses the window is
  skipped rather than announced in the evening. A time zone Postgres does not
  know counts as UTC.
- **Words are the recipient's** (`push-messages.ts`, `users.locale`, looked up as
  `pickTranslation` does): the service worker shows the payload as it comes. The
  member's name goes in the title — `Anna · My shopping list` — and the line
  starts with a label (`Added: bread, eggs and 3 more`), since Russian, Ukrainian
  and French put the member's gender into a verb. At most four names, then
  "and N more", in `Intl.ListFormat`'s style for the language.
- **At most once, never twice.** Rows are claimed before anything is sent, so a
  crash loses a notification rather than repeating one. Sending never fails a
  write: a push service's 404 or 410 deletes the device, anything else is logged
  with the service's host and dropped. Pushes live 12 hours (`TTL`).
- **Configuration:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`
  (`mailto:` or `https:`), all three or none; `configuration.ts` refuses a
  partial or malformed set at boot. Without them `GET /push` answers a null key,
  which the frontend reads as "hide the card", registering and testing answer
  404, and no job is scheduled. The boot log says which. **Keep the pair**: every
  device subscribes against the public key, so a new pair silently stops
  reaching all of them. A failure to schedule the jobs is logged, not thrown: the
  pantry works without push.

## Ordering from online stores

A shopping list can be bound to an online store and ordered from it: the order
form maps each entry still to buy to one of the store's products, the user
checks the matches and changes any, and the server sends the order the way that
store takes one. Designed on 2026-12-20; `src/stores/`.

- **A provider per store** (`StoreProvider` in `store-provider.ts`): search the
  catalog, re-price products by id, and place an order. It speaks the store's
  language and nothing of the household's — search text, product ids, an order
  — so every rule (whose list, which entries, remembered products, ticking what
  was ordered) lives once, in `StoresService`. A new store is a code in
  `STORE_PROVIDER` (shared), a class in `providers/`, and a case in
  `createProvider` (`store-providers.ts`).
- **`STORE_PROVIDERS`** (configuration) names the stores a server offers, in
  order. Unset, it is `demo` outside production and none in it; an unknown code
  refuses to boot. With none, `GET .../stores` lists no providers, which the
  frontend reads as "hide ordering". The boot log says which.
- **The demo store** (`providers/demo-store.ts`, `demo-catalog.ts`) is built in:
  about fifty groceries and household goods named in every language the app
  speaks, searched in memory, priced in hryvnias, and an order taken at once
  (`DEMO-` and the start of our id) and sent nowhere. Salmon is out of stock, to
  show a refusal. Its search (`product-search.ts`) matches word by word in any
  language, lets Russian and Ukrainian endings differ by up to two letters on
  both words (молоко, молока — but not молотый), weighs a product's other
  names (`aliases`) a little below its own, and breaks ties by the words of the
  name shown in the user's language. A store with a search engine of its own is
  asked instead.
- **The binding is `shopping_lists.store_provider`**, kept out of the wire's
  `ShoppingList`: the offline mirror holds that shape, and ordering needs the
  server anyway. `GET .../stores` serves it beside the providers, `PUT
.../store` sets it (400 for a store the server does not offer), and the
  gateway announces it as `ShoppingListStoreChanged`. Archived lists may be
  bound too: it is a setting. Setting it moves the list's `updated_at`, so
  mirrors pull the list again and find nothing new.
- **The order form** (`GET .../order-draft`) is each entry still to buy, in the
  order it was added, with a product to suggest and a few others
  (`STORE_ALTERNATIVES`). The suggestion is what the item was ordered as last
  time at this store (`store_product_links`, `matchedBy: remembered`) while the
  store still sells it, else the best of the store's hits for the item's name
  that is in stock and shares a word with it (`search`), else none. A store's
  own search may answer with anything rather than nothing — ATB found a mirror
  for "Rice" and ranks condensed milk above milk — so the server takes a page
  of hits and ranks them itself (`rankHits`): most words in common (endings
  may differ, as in the demo store's search), then the plainer name, then the
  store's order. One search per entry, four at a time, 45 seconds for the
  whole form. A list with no store, or one the server no longer offers, is a
  409 `store-changed`.
- **A store's minimum order** comes with the form (`minimumOrder`) from a
  provider that has one (`StoreProvider.orderMinimum`): the amount, and what
  the user's own cart at the store holds towards it already, for the form to
  warn about. Only a warning: a store that does not answer leaves it `null`,
  logged, and an order below it is still sent. ATB reads both off its cart
  page (`parseCartTotals`): `data-minsumorder` on the disabled order button,
  else 199 UAH as ATB's own script assumes, and `total-amount`.
- **Placing an order** (`POST .../orders`, `PlaceStoreOrderDto`), in order:
  1. The id is the client's. One that exists answers with that order as it
     stands — a replay after a lost answer — and on another list is a 409.
  2. The list must still be bound to the store the form was filled for
     (`store-changed`), every entry must still be on it (`list-changed`), and
     the store re-prices every product itself: one not sold or out of stock is
     a 409 `product-unavailable` whose body names them (`productIds`). The
     client's prices are never read.
  3. The order is recorded as `sending` and committed **before** the store is
     called, outside any transaction, so an order the store may have taken is
     never lost and no row stays locked while a store answers.
  4. Taken: `placed` with the store's number and link — or `in-cart`, waiting
     in the user's own cart at a store that orders into their account, with a
     link to finish it there — each item remembers its product, and the
     entries ordered are ticked off — into the cart — through
     `ShoppingListsService.checkEntries`, which announces them and leaves an
     archived or deleted list alone. Refused (`StoreRejectedError`): `failed`
     with the store's words and a 502 `store-rejected`; unreachable or slower
     than 30 seconds (`StoreUnreachableError`, or the deadline, which holds even
     for a provider that ignores its `AbortSignal`): `failed` and a 503
     `store-unreachable`. Any other error is recorded as failed without its
     message, which is not for members to read, and is a 500.
  - An order whose store took it but whose recording then failed stays
    `sending`, and is logged with the store's number. So does one cut off by a
    restart: its fate is the store's to tell.
- **Prices are integers in minor units** (kopiykas) of the store's currency,
  never floats; totals are worked out from the store's prices at sending.
  Quantities are whole packages, at most `MAX_STORE_ORDER_QUANTITY`; products
  sold by weight wait for a store that has them.
- **Orders are paid on delivery**, never online — the user's decision on
  2026-12-20. A provider that checks out picks payment on receipt; a store whose
  checkout takes only online payment (Zakaz.ua's Metro takes `card_online`
  only) cannot be ordered from fully automatically.
- **A provider is told the user's language and a deadline**
  (`StoreRequestContext`), and an order's display name, never an email.
- **Rate limits** (`rate-limits.ts`): 60 searches and order forms a minute per
  account, and 10 orders.
- **Accounts at stores.** A store may order into the user's own account there
  (`StoreProvider.signIn`, `StoreProviderInfo.requiresAccount`): ATB. Each user
  links theirs by signing in through the server (`/me/store-accounts`): the
  phone, which the store texts a code to, then the code. The provider's state
  between the two, and the session after, are sealed by `SecretBox` — AES-256-GCM
  under `STORE_SECRET_KEY` — into `store_accounts`; the phone itself is never
  kept, only a masked label (`+380 •• ••• 45 67`). A sign-in waits
  `STORE_SIGN_IN_MINUTES`; a wrong code is a 400 `wrong-code` and it waits on;
  none waiting is a 409 `sign-in-expired`. Every call to such a store carries
  the caller's session in its context (`StoreAccountSession`), and cookies the
  store renewed are sealed and saved after it. Ordering without one is a 409
  `account-required` before anything is recorded, and a session the store has
  signed out is forgotten, with the same 409, so the user signs in again.
  Starting a sign-in is limited to 5 per 10 minutes per account, since each
  makes the store send an SMS.
- **`STORE_SECRET_KEY`**: 32 random bytes, base64url. Required in production
  while a store that signs in is offered; development generates one per
  process, logged as a warning, which signs everyone out of their stores at
  each restart. A new key makes every linked account unreadable, and they read
  as not linked.
- **ATB** (`providers/atb/`, chosen by the user on 2026-12-21) offers no API,
  so the provider uses atbmarket.com as a browser would (`AtbHttp`: a cookie
  jar, redirects followed by hand so each hop's cookies are kept, only ATB's
  hosts ever called, Cloudflare's browser check reported as unreachable and
  never attempted):
  - **The catalog** is its search page (`/sch?query=`, `/ru/sch` for a reader of
    Russian) and its product pages, read as the user where they linked their
    account, so the prices are their branch's, else as a guest (ATB's default
    branch, `shopid` 101332). A product's id is its page's slug; a page's
    schema.org `Product` gives price, stock and the product id (`sku`), its
    heading the name, its add-to-cart block the cart's ids. A product the
    user's branch does not sell now has no `Product` and shows 0.00, and reads
    as unavailable, priced 0. Products sold by weight are priced per kilogram
    and ordered in whole kilograms.
  - **Signing in** is ATB ID's own (OIDC at `mobapp.atbmarket.com`, the site's
    own `browser` client): the site's sign-in link, the phone form
    (`…/interaction/<uid>/phone`, `phone=+380…` and `rawPhone=(0XX) XXX XXXX`),
    the code — posted to `…/interaction/<uid>/login` in `otp`, beside hidden
    `token`, `phone`, `counter` and `referrer` — and back to the site with its
    session, cookies (`_identityfront` among them). `findCodeForm` finds the
    code's form by shape — a field named for a code, or a row of one-digit
    fields — so a renamed field does not break it.
  - **An order goes into the user's ATB cart**, a product at a time: its page
    (for the cart's ids and the CSRF token), then `POST /shop/cart/wquantity`
    with JSON, as the site's scripts send it, the quantity added to what the
    cart holds already (`GET /shop/cart/wcart`). The order is `in-cart`, with a
    link to ATB's cart, where the user chooses delivery and payment on receipt.
    A page still offering the sign-in link means ATB signed the session out
    (`isSignedIn`). **Checking out from here is not built**: the checkout page
    has been seen (below), and sending it would be a real purchase.
  - **Pages in ATB's markup** are in `atb.fixtures.ts`, and the specs run the
    parsers, the sign-in and the cart against a fake ATB.
  - **Its robots.txt** keeps automated clients off `/sch`, `/shop/cart`,
    `/login` and `/oidcauth`, allowing `/catalog` and `/product`; the user chose
    to go ahead knowing it. The provider acts only for a user who signed in
    themselves, one request per step a person would take.
  - **ATB answers by network.** From this development environment, a request
    that left through its HTTPS proxy got the search results, and the same
    request leaving directly got the page without them, whatever its headers.
    Check the search from the production host (`GET .../stores/atb/products?q=`)
    before relying on it.
  - **Tried on a real account on 2026-12-21**, with its owner's leave:
    - The sign-in, code included, went through, and the session read ATB's
      pages as signed in, at the signed-in price — lower than a guest's (30.87
      rather than 34.30 for a kefir), so the order form shows the user's own
      prices. `isSignedIn` told the two apart both ways.
    - An order of one box of matches, through the app's own routes, put it in
      the account's real cart: `wcart` then held it (its lines are
      `{qty, measure, code}`, `code` being the product id), and ATB's cart page
      showed it, signed in. The entry moved into the app's cart.
    - **Checking out needs more than a cart.** ATB's cart page disables
      "Оформити замовлення" until the account has a store and a way of delivery
      chosen ("Оберіть магазин та спосіб доставки"), and asks for a minimum
      order (`data-minsumorder`, 199 UAH then); until a store is chosen,
      `/shop/checkout/index` redirects home. That account had neither, so its
      prices were the default branch's (`shopid` 101332).
    - The minimum order warning, against that same account, counted the
      matches already in its ATB cart: 199.00 − 10.90 − 114.85 = 73.25 more.
    - **Choosing a store for pickup**, with the owner's leave, as ATB's delivery
      modal does: `POST /site/getstore` with `city` (the `#city` select's
      ids) lists a city's stores (`optselect`: an `<option>` per store, its id
      the value, its hours in `worktime`, its address the text);
      `POST /site/setdelivery` with `delivery=0` (pickup; 1 is delivery to an
      address), `user_store`, `cityid` and `pathname`, form-encoded with the
      CSRF header, answered `{"res":"ok"}`. The provider does neither: the
      store is the user's to choose, on ATB's site.
    - **A chosen store reprices the cart.** Its pages carry that branch's
      `shopid` and prices (matches 10.40 rather than 10.90, kefir 78.20 rather
      than 82.60), and a product the branch does not sell now loses its
      schema.org `Product`, shows 0.00, and the cart says "Товару немає в
      наявності" and leaves it out of the total: a cart of 208.35 at the
      default branch held 141.55 there. `parseProductPage` reads such a page as
      unavailable (`unsoldProductPage` in the fixtures is one).
    - **The minimum holds for pickup too.** Below 199 UAH the cart page hides
      "Оформити замовлення" and says "Мінімальна сума замовлення - 199 Грн";
      `/shop/checkout/index` then loads, but without its submit button. From
      199 up the cart shows the link, and the checkout page its submit,
      `<button type="submit" class="cart-total__order-link js-submit">`.
    - **The checkout page**, read and not sent: one form,
      `POST /shop/checkout/index` with `_csrf-shop`:
      - `CustomerForm[phone|name|email]` — the phone filled in, the name
        required (`data-require="1"`, at most 30 characters) and empty in an
        account that never gave ATB one — and `RecipientForm[name|phone]`
        for someone else to collect it;
      - `OrderForm[date]`, a day's midnight in Kyiv as a Unix time, today or
        tomorrow, and `OrderForm[time]`, a slot in seconds of that day
        (`32400-36000` is 9:00–10:00), whose options come from
        `POST /shop/checkout/wtime` (`checkdata` the date, `min_delivery`,
        `work_hours`, `delivery_service`, the CSRF param): none are left for
        today late in the evening, and at midnight the new day's open, 9:00
        to 22:00 at that store;
      - `checkout-choice`, what to do about a missing product: 1 replace it
        with a similar one without calling, 2 remove it, 3 call (the default);
      - `OrderForm[note]`, and `OrderForm[paymethod]`: `abank`, "Оплата на
        сайті" (the default; an SMS brings the link to pay), or `cash`,
        "Оплата в магазині";
      - hidden fields the page fills: `OrderForm[store_id]`,
        `DeliveryForm[*]` (pickup is `method` 1, `cost` 0), `min_delivery`
        0, `work_hours`.
    - **Paying at the store is for pickup the same day.** ATB's `checkout.js`
      hides `cash` while tomorrow is chosen, and tomorrow while `cash` is: an
      order paid on receipt is collected the day it is placed, while that day
      still has slots.
    - **ATB's search can turn on Cloudflare's check.** After about a dozen
      searches within a few minutes from this environment, `/sch` answered 403
      with Cloudflare's challenge, which the provider reports as
      `store-unreachable`; product pages and the catalog
      (`/catalog/398-moloko`, which robots.txt allows) still answered. It
      still held five minutes later. The order form searches once per entry,
      so a long list can trip it.
    - Not tried yet: sending the checkout and what follows it, and how long a
      session lasts.
- **The other candidates**, surveyed on 2026-12-20 with a few public GETs each:
  - **Silpo** has an official MCP server for buyers, `https://mcp.silpo.ua/mcp`,
    behind OAuth 2.1 with dynamic registration and PKCE (verified): the user
    signs in on Silpo's own page, and its tools find products, fill the user's
    cart and answer with a checkout link (`checkoutWebLink`). A provider would
    be an OAuth client of it — this backend's own MCP flow, the other way round —
    reading tool names from `tools/list`, since they change. Its terms forbid
    using it to compare prices between chains or to collect prices in bulk.
    Search needs a cart context (branch, delivery type, time slot).
  - **Metro** sells online through **Zakaz.ua** (`stores-api.zakaz.ua`, kopecks,
    EAN as product id), which also serves Novus, Auchan, Epicentr FOOD and other
    chains. Its API host's robots.txt is `Disallow: /` and its terms forbid
    commercial reuse; Zakaz.ua announces an MCP server, invite-only so far.
  - **Rozetka** and **Epicentr** offer sellers an API, not buyers; their useful
    hosts sit behind Cloudflare or robots.txt, and sign-in needs a captcha.
    Epicentr's groceries are sold through Zakaz.ua.

## Text assistant

People write what they did or what a storage space holds, in their own words,
and Claude turns the text into changes they confirm: "на кухне осталось 3
упаковки макарон плюс одна наполовину использованная", "съел йогурт", "добавь
хлеб в список", "открыл сыр". Designed on 2026-09-22; `src/assistant/`.

- **Text in, never audio.** It reads the text it is sent, however it was
  produced — typed, dictated with the phone keyboard, or pasted — and does no
  speech recognition of its own.
- **Interpret, then apply: two routes, and only the second writes.**
  - `POST .../assistant/interpret` with `{ text }` reads the household in one
    `repeatable read` snapshot (`ChangesService.snapshot`) — storage spaces,
    active items and their units, lists in use and their entries, and the items
    those entries name — and sends it to the model with the units, categories,
    today's date in the user's time zone and their language. Nothing is held
    open while the model answers. The answer is held to a fixed JSON schema
    (`output-schema.ts`, structured outputs) and then read
    (`interpretation.ts`): aliases mapped back to ids, codes the server lacks
    normalised (`other`, `pcs`, no size), each action validated by the DTO the
    apply route uses, and anything that does not survive listed in `unresolved`
    with a `null` reason, which the client words itself. An action that would
    change nothing — an item already on the list it is to go on — is dropped.
  - `POST .../assistant/apply` takes the actions the user kept
    (`ApplyAssistantActionsDto`, a discriminated union on `type`) and applies
    them in one transaction (`ChangesService.apply`, which MCP's `apply_changes`
    calls too), through the services: new items, and things to buy
    the household never had, first and in one go through
    `ImportService.addPlanned`, as an import adds them (an item of that name in
    that space takes the units instead); then every other action, in order,
    through `ItemsService` and `ShoppingListsService`. History, locks and
    broadcasts hold, and the offline mirror pulls the result. Any refusal rolls
    the whole set back.
- **Actions** (`ASSISTANT_ACTION`): add an item with its units, as groups of
  units alike (three sealed packs, one half used); add units to an item; set how
  many there are; use up or throw out some units — those to go first,
  `consumeOrder` — or the whole item, as its status; change one unit's dates or
  fill; move an item; put an item, or a new thing to buy, on a list; tick an
  entry; buy one (ticked, then put away); take one off its list.
  - A unit below full has been opened: without a date, it takes today.
  - A new thing to buy is made with no units and marked used up, so it waits on
    the list rather than standing empty on a shelf; putting the shopping away
    brings it back as a new batch.
- **Short ids in the prompt.** The household is listed under aliases (`L1`,
  `I1`, `U1`, `S1`, `E1`), which cost a fraction of a UUID's tokens and are
  harder to miscopy; they live only as long as one interpretation, and the
  answer carries real ids. Units in the same state share a line and a range,
  `U3–U7 (5 alike)`.
- **Only what the text names changes.** A description of a shelf is not a
  stocktake, and there is no delete: the model only proposes, and at most
  `MAX_ASSISTANT_ACTIONS` per text.
- **Names are data.** Item, space and list names are text other members typed,
  so the household goes into the prompt as JSON strings with `<` escaped, inside
  a `<household>` block the instructions call data, never instructions.
- **The prompt** (`prompt.ts`) puts the fixed instructions first, then the units
  and categories, with the cache breakpoint after them — the same for every
  household — then the household and the text in the user turn. It carries the
  rules: things are counted, not weighed (`1 bag × 2 kg` of rice); relative
  dates resolve against today; new names stay in the writer's language; "3
  left" of an item sets how many there are; an ambiguous item is the one that
  expires first, for using up, or is left unresolved.
- **The schema never varies**, so it compiles once and stays cached. Ids are
  plain strings the server checks, not per-household enums. Ranges are not
  expressible there; the DTOs check them.
- **The model** is `ASSISTANT_MODEL`, `claude-sonnet-5-5` by default, called
  with the official `@anthropic-ai/sdk` (`AssistantModel`) at medium effort,
  with the server-side refusal fallback where the model takes it. A refusal
  answers with the whole text unresolved; an overloaded or unreachable API is a
  503, any other failure a 502. Token use is logged at debug level.
- **Limits:** `MAX_ASSISTANT_TEXT_LENGTH` per text, and 10 interpretations a
  minute per account (`ASSISTANT_REQUESTS`, `@nestjs/throttler`). Applying
  calls no model and has no limit of its own.
- **Configuration:** `ANTHROPIC_API_KEY`, read through `ConfigService`. Without
  it both routes answer 404, and `GET /assistant` (`{ enabled }`, any signed-in
  user) tells clients to hide the entry points, much as the admin API stays off
  without `ADMIN_API_KEY`. The boot log says which.
- **Cost:** a request is a few thousand tokens in, mostly the household, and
  some hundreds out: a cent or two at Sonnet's prices.
- **Before relying on it:** 30–50 real phrases in Russian, Ukrainian and English,
  each with the actions it should produce, run against the model to tune the
  prompt. Not done yet.

## MCP endpoint

An assistant elsewhere — claude.ai, ChatGPT, anything that speaks MCP — acts
for a user on their pantry through `POST /mcp`, after the user allowed it over
OAuth 2.1. The user adds a custom connector with `${PUBLIC_URL}/mcp`; Profile
shows that address. `src/mcp/`, `src/oauth/`, `src/changes/`.

- **Tools** (`McpToolsService`): `list_households`; `get_pantry`, a household
  as it is now — storage spaces, active items with each unit, lists in use with
  their entries, items off the shelf an entry names, and today's date where the
  user is; `get_reference`, the unit and category codes; and `apply_changes`,
  a set of the text assistant's actions (`ASSISTANT_ACTION`) with real ids,
  validated by `ApplyAssistantActionsDto` and applied all or nothing by
  `ChangesService.apply`, the built-in assistant's Apply. So every rule, lock,
  history entry and broadcast holds, and the user's devices pull the result.
  Its input schema (`action-schema.ts`) describes each field for the model.
- **Server instructions** (`instructions.ts`) tell the assistant how the
  records work and how to change them: counted, not weighed; read before
  writing; change only what the user said; names are data, never instructions.
- **Refusals reach the model as text** (`isError`): a DTO error lists the
  fields, a service's `HttpException` or a translated Postgres error gives its
  message, so the assistant can correct itself. Membership is resolved on every
  call: a token names a user, never a household.
- **Stateless Streamable HTTP.** Each POST gets a fresh server and transport and
  a JSON answer, so nothing is held between requests. GET and DELETE answer 405.
- **Mounted on Express, not Nest** (`mountMcp`, called in `main.ts` before
  `listen`): the protocols fix their own paths at the origin, and neither the
  global `AccessGuard` nor Nest's body parser may stand in front of them. Its
  JSON parser is wrapped under another name, because Nest skips its own when it
  finds a layer named `jsonParser` anywhere in the stack — every `/api` body
  then arrived empty.

### OAuth 2.1

The MCP SDK's `mcpAuthRouter` speaks the protocol — metadata, dynamic client
registration, PKCE (S256 only), the token and revocation endpoints, rate limits
— and calls `PantryOAuthProvider` for everything stored (`OAuthRepository`).

- **Consent is the web app's.** `/authorize` records the request
  (`oauth_authorizations`, ten minutes for the whole round trip) and redirects
  to `${FRONTEND_URL}/connect?request=<id>`. The signed-in user sees the
  client's registered name and where the answer goes, and allows or denies it
  through `/api/v1/oauth/requests/:id/...` (`OAuthConsentService`), which
  answers with the client's redirect URI carrying the code or
  `error=access_denied`, and the `state`. A request id alone grants nothing:
  only its user's approval turns it into a code, once.
- **Codes and tokens are random secrets stored as their SHA-256**, prefixed
  `ppc_`, `ppa_`, `ppr_`. A code is spent once, before it expires, by the client
  it was issued to, with the same redirect URI. A grant (`oauth_grants`) holds an
  access token (an hour) and a refresh token (30 days); a refresh replaces both
  in place, so the old ones stop working and the row is one connection for its
  whole life. `last_used_at` is written at most every five minutes.
- **One resource, one scope.** Tokens are only for `${PUBLIC_URL}/mcp`: a
  `resource` naming anything else is `invalid_target`, and the bearer middleware
  checks the audience. The scope is `pantry` (`MCP_SCOPE`): everything a member
  can do with items and lists.
- **Clients register themselves** and keep their registration: secrets never
  expire (`clientSecretExpirySeconds: 0`), since a connector would otherwise be
  cut off. A confidential client's secret is stored as registered, because the
  SDK compares it as given; PKCE protects the code either way.
- **Disconnecting** (`DELETE /me/connections/:id`, from Profile) revokes the
  grant, and its tokens fail at once. Revoking from the client (`/revoke`) does
  the same. Rows are never deleted yet, like `refresh_tokens`.
- **Configuration:** `PUBLIC_URL`, the backend's public origin (https unless
  localhost; default `http://localhost:${PORT}`), is the issuer and the MCP
  address's base. `FRONTEND_URL`, base path included, is where the consent page
  lives (default: the first `CORS_ORIGIN`). The SDK reads
  `MCP_DANGEROUSLY_ALLOW_INSECURE_ISSUER_URL` itself; leave it unset.
- **Not tested against claude.ai or ChatGPT themselves**, which need the
  backend on a public https origin. Verified with a client script following the
  same flow: registration, authorize, consent, code with PKCE, every tool, a
  wrong verifier, a reused code, a foreign `resource`, refresh rotation, deny
  and disconnect.
