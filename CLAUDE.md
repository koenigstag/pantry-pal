# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Run from the repo root; Turborepo fans each task out across packages.

```bash
pnpm dev           # builds shared, then both apps in watch mode
pnpm build         # topological build: shared → apps
pnpm type-check    # tsc --noEmit everywhere
pnpm test          # vitest, in the packages that have tests
pnpm lint          # oxlint          (lint:fix to autofix)
pnpm format        # oxfmt           (format:check to verify)
pnpm clean         # removes dist/ and .turbo/
```

Scope a task to one package:

```bash
pnpm --filter @pantry-pal/backend run build
```

**Tests run on vitest, in `apps/backend` only so far**: `*.spec.ts` beside the
code they test, excluded from the build by `tsconfig.build.json` and type-checked
with the rest. They cover pure functions — the recipe import's parsing and the
ingredient stems — and need no database. A package gains tests by adding a
`test` script; `turbo.json`'s `test` task already orders it after `^build`.

## Architecture

Four packages; `packages/shared` is the hub everything else depends on.

```
apps/backend     NestJS 12 · REST + Socket.IO · CommonJS via tsc
apps/frontend    React 19 + MobX 7 · React Router 8 · Tailwind 4 · Vite 8 · ESM
packages/shared  constants · DTOs · utils · typed WebSocket contract
packages/db      Drizzle + pg · ESM · schema, repositories, transactions
```

Dependency direction is one-way and must stay that way:
`db → shared`, `backend → {shared, db}`, `frontend → shared`. Nothing depends on
an app, and `shared` depends on nothing in the workspace.

`packages/db` owns the Drizzle schema, repositories and the transaction layer.
Repositories are plain classes with no Nest decorators; `apps/backend` bridges
them into DI with a `useFactory`. Details, including why `@Transactional()` is
written in legacy decorator form, are in `packages/db/CLAUDE.md`.

### Build ordering is load-bearing

Every task in `turbo.json` declares `"dependsOn": ["^build"]`, so `shared` is
built before anything else builds, type-checks or starts. `vite.config.ts` even
imports from it at config-load time.

If you see `Cannot find module '@pantry-pal/shared'`, build shared first — do
not work around it by importing across package `src/` directories.

### Two transports, one write path

Services publish every mutation onto `ChangeFeed` (an RxJS `Subject`).
`PantryGateway` subscribes once and broadcasts to the affected household's
room. Controllers and the socket gateway both go through the services, so a
write over either transport fans out exactly once, and neither transport
depends on the other (no circular DI). Publishing waits for the transaction to
commit (`runOnCommit` in `@pantry-pal/db`), so a rolled-back write is never
announced.

**Do not emit socket events from a service or controller directly.** Publish a
change and let the gateway broadcast it.

### Households scope everything

Every domain row belongs to a household, and every household route checks the
caller's membership before a service runs. Callers sign in with email and
password and authenticate with a short-lived JWT access token, renewed through a
rotating refresh token; the browser keeps both in localStorage, shared by every
tab. With `DEV_AUTH=true` a development sign-in needs no password. Global
reference data (units, categories, default locations) and password resets go
through `/admin`, authenticated by an API key.
Details in `apps/backend/CLAUDE.md`.

### Items know what they are: ingredients

An item may name an **ingredient** (`items.ingredient_id`, `en:whole-milk`):
what it is whatever the household calls it, so recipes can be matched against
it. New food and drink takes the one its name says it is (`Молоко
Простоквашино` is milk), and the Recipes page offers to work it out for items
that have none. Ingredients are global reference data imported from the Open
Food Facts taxonomy (ODbL; the item form credits it), named in every language
the app speaks, with `pnpm --filter @pantry-pal/db db:ingredients`, never
written through the API. Until that import has run, the item form's
ingredient search finds nothing and nothing is tagged. Details in
`packages/db/CLAUDE.md`.

### Recipes are Cooklang

A household keeps recipes imported from recipe sites by link, and sees
recommendations: a **starter catalogue** of about forty everyday recipes the
backend ships in every language (`apps/backend/src/recipes/catalogue/`), synced
at every boot, plus any written through `/admin/recipes`. Each is Cooklang text
plus the JSON the backend parses from it. **"From what you have"** ranks them by
what the household lacks, in the reader's language; a missing ingredient can be
marked as at home (tagging the item), bought, or made a staple, and **"Cooked"**
takes a recipe's amounts off the shelves, once per confirmation, undoably. None
of it needs `ANTHROPIC_API_KEY`. Online only. Details in `apps/backend/CLAUDE.md`
(Recipes, Cooking).

### The frontend works offline, from a mirror

`PantryStore` shows the household as the device holds it: an offline mirror
(RxDB over IndexedDB) that replicates with the server through the backend's
`sync` routes. Everyday writes — items, and what is on shopping lists — land in
the mirror first and are pushed when the server can be reached; the server
applies each through the same services as a REST write, so its rules and
broadcasts still hold. Editors, putting the shopping away and account settings
stay online-only REST writes. Details in `apps/frontend/CLAUDE.md`, and the sync
protocol in `apps/backend/CLAUDE.md`.

### The text assistant

With `ANTHROPIC_API_KEY` set on the backend, people can write what they did in
their own words — "съел йогурт", "добавь хлеб в список" — and Claude proposes the
changes as a preview they tick. Only the user's Apply writes, through the same
services as the forms. Details in `apps/backend/CLAUDE.md`.

### Assistants elsewhere, over MCP

`POST /mcp` at the backend's origin is an MCP server that claude.ai, ChatGPT or
any MCP client can connect to as a custom connector. It authorizes with OAuth
2.1 — dynamic registration, PKCE, a consent page in the web app — and its tools
read a household and apply the same actions as the built-in assistant, through
the same services. Details in `apps/backend/CLAUDE.md` (MCP endpoint).

### Ordering from online stores

A shopping list can be bound to an online store and ordered from it: an order
form maps each entry still to buy to one of the store's products, the user
changes any match, and the server sends the order the way that store takes one
— a provider per store in `apps/backend/src/stores/`. `STORE_PROVIDERS` names
the stores a server offers; the built-in demo store is on by default outside
production. ATB, through its own website, orders into the user's own ATB cart,
which they link by signing in with their phone; the session is kept encrypted
under `STORE_SECRET_KEY`. What was ordered moves into the cart. Details in
`apps/backend/CLAUDE.md` (Ordering from online stores).

### Push notifications

With VAPID keys set on the backend, a device can be told — app closed — what
expires today (at nine, where its user is), what other members put on a list or
bought, and who joined the household; each a switch per device, on Profile. It
is Web Push: the generated service worker imports `public/push-handler.js` to
show them. Writes record what happened in an outbox, inside their own
transaction, and pg-boss jobs send it in each recipient's language once the
member has paused. Details in `apps/backend/CLAUDE.md` (Push notifications) and
`apps/frontend/CLAUDE.md` (Push notifications).

## Gotchas that will bite

### NestJS 12 is ESM-only

The backend still emits **CommonJS**, which works only because Node >= 22.12
supports `require()` of ESM. `apps/backend/tsconfig.json` therefore uses
`"module": "nodenext"` — that is what lets `tsc` model this. Reverting to
`"commonjs"` + `"node10"` compiles and runs, but silently loses the ability to
resolve `exports` subpaths such as `@pantry-pal/shared/dto`.

### DTOs live behind `@pantry-pal/shared/dto`, not the root barrel

`class-validator` decorators call `Reflect.getMetadata` **at module-evaluation
time**, and that function is not JavaScript — the `reflect-metadata` polyfill
installs it. Re-exporting the DTOs from the root barrel makes every consumer pay
for it and **crashes Vite's config loader**.

Keep the root barrel free of runtime dependencies. `src/dto/index.ts` imports
`reflect-metadata` itself so the entry is self-contained.

### esbuild does not implement `emitDecoratorMetadata`

`shared` is bundled by tsup/esbuild, so **every validation rule must be
explicit** — `@IsInt()`, `@IsIn([...])`, `@Type(() => Number)`. Rules relying on
inferred `design:type` metadata receive `undefined` and silently fail to
validate. (The backend's own source is compiled by `tsc` with
`emitDecoratorMetadata: true`, so Nest DI is unaffected.)

### `useGlobalPipes()` applies to WebSockets too

The global `ValidationPipe` validates socket payloads as well as HTTP bodies,
but raises `BadRequestException`, which the WebSocket layer reports to clients
as a bare "Internal server error". `WsExceptionFilter` re-wraps it. Do not add a
second validation pipe to gateway handlers — the global one already ran.

### Express 5 changed query parsing

Nest 12 runs on Express 5, whose `query parser` defaults to `simple`, silently
breaking `?tags[]=a&tags[]=b` and `?filter[name]=x`. `main.ts` restores it with
`app.set('query parser', 'extended')`. Leave that in place.

### Turborepo hides undeclared environment variables

Turborepo 2 runs tasks in strict env mode: a task's process sees only the
variables declared under `env` or `globalEnv` in `turbo.json`, plus `VITE_*`,
which it infers for Vite. Anything else set in the shell or CI is dropped
without a warning. Undeclared, `BASE_PATH=/x pnpm build` would build for `/`.
`.env*` files are unaffected, because the apps read them from disk. Declare any
variable a task reads from its environment in `turbo.json`; that also puts it
in the cache key.

## Tooling

- **oxlint and oxfmt — not ESLint or Prettier.** Configs are `.oxlintrc.json`
  and `.oxfmtrc.json`. Both are Rust-based and run in well under a second.
  Disabled rules carry a reason in the config; keep that habit.
- **Node is pinned** to 24.21.0 (`.nvmrc`), declared in every package's
  `engines`, and **enforced** by `engineStrict: true` in `pnpm-workspace.yaml` —
  a mismatched Node version fails `pnpm install` outright.
- **pnpm 11**, declared once via `packageManager` at the root. Do not duplicate
  that field into sub-packages.
- `allowBuilds` in `pnpm-workspace.yaml` allowlists install scripts (pnpm >= 10
  blocks them by default). esbuild needs it.

## Environment files

Every package ships a `.env.example`. Real values go in `.env.local`, which is
git-ignored and takes precedence over `.env`. The backend loads them via
`ConfigModule`; the frontend via Vite's `loadEnv`, where only `VITE_`-prefixed
variables reach browser code.

## Deployment

`.github/workflows/deploy-pages.yml` publishes the frontend to GitHub Pages on
every push to `main`, or when run by hand from the Actions tab. Pages serves
static files only: the site calls the backend named by the **repository
variable** `VITE_BACKEND_URL` directly, with no proxy in between
(`apps/frontend/src/services/backendOrigin.ts`). That backend's `CORS_ORIGIN`
must list the site's origin. Without the variable, pages that need the API show
their load error. The repository's Pages source must be set to _GitHub Actions_
once, in its settings.

- A project site is served under `/<repo>/`. The workflow passes that path as
  `BASE_PATH`, which sets Vite's `base`, and the router takes its `basename`
  from `import.meta.env.BASE_URL`. Link through the router: a hard-coded
  `href="/…"` escapes the base path.
- Pages has no SPA rewrites. The workflow copies `index.html` to `404.html`, so a
  deep link boots the app (with a 404 status) and the router takes over.
- Actions are pinned to commit SHAs, with the version in a comment; update both
  together. No dependency cache is restored, so nothing another run wrote can
  reach the published site.

## Conventions

- Values shared between the apps (ports, paths, event names, roles, statuses,
  unit kinds) belong in `packages/shared/src/constants.ts`. A literal
  duplicated across both apps will drift. `packages/db` generates its CHECK
  constraints from these same lists rather than defining its own.
- Units and categories are rows, not constants: read them from `GET /units` and
  `GET /categories`.
- Dates cross the wire as ISO-8601 **strings**, never `Date` — JSON has no date
  type, so a `Date` in a wire type is a lie after `JSON.parse`.
- The frontend imports DTOs as values only where it needs runtime validation;
  `import type` elsewhere keeps the validation runtime out of the bundle.
