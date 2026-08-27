# Phase 1: Shared Household Account - Research

**Researched:** 2026-08-27
**Domain:** Appwrite Cloud (Frankfurt) BaaS setup + React 19/Vite 8 static PWA-precursor SPA + Cloudflare Pages deploy; walking-skeleton scaffold that also delivers full shared-auth + children CRUD
**Confidence:** MEDIUM-HIGH (stack versions HIGH/verified; Appwrite API details MEDIUM — from official docs this session, not run end-to-end; deployment MEDIUM)

## Summary

Phase 1 stands up an Appwrite Cloud project in the Frankfurt region (Auth + Databases), a single shared email/password account provisioned once in the console, and a bare React 19 + Vite 8 SPA deployed to Cloudflare Pages. It also locks the irreversible data-model conventions: `"YYYY-MM-DD"` string columns (Appwrite has no date type), client-generated UUID document IDs, `$createdAt`/`$updatedAt` system fields, a year-keyed `year_configs` table seeded for 2026 (15/35), and two fixed `parents` rows.

The dominant technical facts for planning: (1) the Appwrite **web SDK is `appwrite@26.x`** and since v19 **all SDK methods take a single options object** (`account.createEmailPasswordSession({ email, password })`, `tablesDB.createRow({ databaseId, tableId, rowId, data })`) — every pre-2025 tutorial online uses the deprecated positional form; (2) the Databases API was renamed to **TablesDB** (tables/rows/columns) in the 1.8-era SDK — `tablesDB.listRows()` returns `{ total, rows }`; (3) Appwrite Cloud without a custom endpoint domain serves a **cross-site** session cookie that Safari/iOS blocks, so the SDK falls back to a `cookieFallback` token in `localStorage` — this works for MVP but is subject to iOS storage eviction (a Phase 4 concern, note it now); (4) the Appwrite project **must** have `localhost` and the `*.pages.dev` domain registered as Web platforms or CORS blocks every call; (5) schema is defined in `appwrite.config.json` and applied with `appwrite push tables` — there is **no** data-seeding CLI command, so seed with a `node-appwrite` script using a server API key.

**Primary recommendation:** Scaffold `npm create vite@latest` (react-ts), add `appwrite`, `@tanstack/react-query` (+persist), `react-router`, `zod`, `date-fns`; put every Appwrite import behind `src/api/*`; define `children` / `parents` / `year_configs` in `appwrite.config.json`; seed via `scripts/seed.mjs` (node-appwrite + API key, idempotent on 409); deploy static `dist/` to Cloudflare Pages with a `public/_redirects` SPA fallback and `NODE_VERSION=22` (or 24) build env. Do **not** add `vite-plugin-pwa` or any service worker in Phase 1.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Credential storage, password hashing (Argon2), login rate-limiting | Appwrite Cloud (Auth) | — | BaaS owns auth; never hand-rolled |
| Session issue / persist / revoke (concurrent devices) | Appwrite Cloud (Auth) + Browser (`localStorage` fallback token) | — | Appwrite issues; browser stores the fallback token when the cross-site cookie is blocked |
| Password recovery email (SMTP send, token, 1h expiry) | Appwrite Cloud (Auth + SMTP) | — | `createRecovery`/`updateRecovery`; Cloud default sender for MVP |
| Data persistence (`children`, `parents`, `year_configs`) | Appwrite Cloud (Databases/TablesDB, Frankfurt) | — | EU-resident special-category data |
| Access control (who can read/write rows) | Appwrite Cloud (table-level permissions, `Role.users()`) | — | Deny-by-default; anon key alone reads/writes nothing |
| Schema definition & migration | Repo (`appwrite.config.json`) + Appwrite CLI | — | Schema-as-code, reviewable in git (D-03) |
| Seed data (2 parents, 2026 limits) | Repo (`scripts/seed.mjs`, node-appwrite + API key) | Appwrite console (manual fallback) | No CLI data-seed command exists |
| Input validation (child name, date format, real-calendar-date) | Browser (`src/schemas/*` zod) | Appwrite column constraints (size/required) | Client validates UX; Appwrite enforces storage shape |
| Client-generated document IDs (UUID) | Browser (`crypto.randomUUID()`) | — | Idempotent retried creates (D-12) |
| Server-maintained timestamps | Appwrite Cloud (`$createdAt`/`$updatedAt`) | — | No custom timestamp columns (D-13) |
| Server-state cache / retry / offline-view hydration | Browser (TanStack Query + persist) | — | Removes hand-rolled loading state; sets up Phase 4 |
| Routing (login / children / settings placeholder / overview placeholder) | Browser (React Router) | — | ~4 client routes, pure SPA |
| Static asset hosting + HTTPS + SPA fallback | Cloudflare Pages (CDN) | — | No SSR; `dist/` only; sick-day data never transits this tier |
| Browser-only API isolation (storage, env, standalone detection) | Browser (`src/platform/*`) | — | Keeps a later Capacitor wrap cheap (D-06) |

## Standard Stack

All versions verified against the npm registry on 2026-08-27 via `npm view`.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `appwrite` (web SDK) | `26.2.0` | Appwrite Auth + TablesDB client in the browser | Official Appwrite web SDK; the only supported browser client `[VERIFIED: npm registry]` `[CITED: appwrite.io/docs/references/cloud/client-web]` |
| `react` / `react-dom` | `19.2.8` | UI framework | Project stack decision (CLAUDE.md / PROJECT.md); largest ecosystem `[VERIFIED: npm registry]` |
| `vite` | `8.2.2` | Build tool / dev server | De-facto SPA bundler; outputs static `dist/`. **Requires Node `^20.19.0 || >=22.12.0`** `[VERIFIED: npm registry]` |
| `@vitejs/plugin-react` | `6.1.0` | React fast-refresh + JSX transform for Vite | Standard React+Vite plugin `[VERIFIED: npm registry]` |
| `typescript` | `5.9.x` (recommended) — `7.0.2` is `latest` | Type safety for quota-math and status enums | Pin **5.9.x**: TS 7 (native compiler) is `latest` on npm but ESLint/Vite-plugin ecosystem support is still settling in 2026-08; language semantics are identical `[VERIFIED: npm registry]` `[ASSUMED: TS7 tooling-lag]` |
| `@tanstack/react-query` | `5.102.7` | Server-state cache, refetch, retry | Removes hand-rolled loading/error state; is the Phase 4 offline-view mechanism `[VERIFIED: npm registry]` |
| `react-router` | `8.3.0` | Client routing (~4 routes) | Most common React SPA router; native Cloudflare Pages SPA-fallback story. `version-7` tag = `7.18.2` if v8 churn is a concern `[VERIFIED: npm registry]` |
| `zod` | `4.4.3` | Runtime validation of form input + date strings; shared TS types | Standard; `z.infer` gives one source of truth for DTOs `[VERIFIED: npm registry]` |
| `date-fns` | `4.4.0` | Calendar-date helpers (used sparingly in Phase 1) | Project stack decision; avoid moment.js `[VERIFIED: npm registry]` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@tanstack/react-query-persist-client` | `5.102.7` | Persist query cache | Wire it in Phase 1 (thin) so Phase 4 offline-view is config-only; version-locked to `react-query` `[VERIFIED: npm registry]` |
| `@tanstack/query-sync-storage-persister` | `5.102.7` | Persister backend | Pair with `idb-keyval` (not `localStorage`) `[VERIFIED: npm registry]` |
| `idb-keyval` | `6.3.0` | ~600-byte IndexedDB KV wrapper | Storage target for the query persister `[VERIFIED: npm registry]` |
| `node-appwrite` | `28.0.0` | Server SDK for the seed script (API-key auth) | Only in `scripts/`, never bundled into the client `[VERIFIED: npm registry]` (SUS: too-new — see audit) |
| `appwrite-cli` | `27.2.1` | `appwrite init` / `appwrite push tables` — schema-as-code | Dev dependency or `npx`; not runtime `[VERIFIED: npm registry]` (SUS: too-new — see audit) |
| `cross-env` | `10.x` | Set `TZ=America/Los_Angeles` for the timezone test run cross-platform | The date-string TZ test (PITFALLS 2); `TZ` must be set before Node starts `[ASSUMED]` |

### Development Tools
| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| `vitest` | `4.1.11` | Unit tests (date validator, api/ mappers) | Same config as Vite; `V3` tag = `3.2.7` if v4 friction `[VERIFIED: npm registry]` |
| `@testing-library/react` | `16.3.2` | Component tests (login form, children list) | Standard `[VERIFIED: npm registry]` |
| `jsdom` | `30.0.1` | DOM env for Vitest | Standard `[VERIFIED: npm registry]` |
| `@types/react` | `19.2.18` | React types | Match React 19 `[VERIFIED: npm registry]` |
| `eslint` | `10.9.1` + `prettier` `3.9.6` | Lint/format | Flat config; add a rule/test forbidding `15`/`35` literals (PITFALLS 5) `[VERIFIED: npm registry]` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `react-router` | `@tanstack/react-router` `1.170.32` | Type-safe params, pairs with TanStack Query — but more ceremony than 4 routes need; either is acceptable per CONTEXT discretion |
| `react-router` v8 | `react-router` v7 (`7.18.2`) | v7 is battle-tested; v8 is recent. Both support `createBrowserRouter`. Pick v8 unless plan-check flags churn |
| Tailwind CSS 4 (`4.3.3`) | Plain CSS / CSS Modules | Tailwind v4 is CSS-first config (`@theme`), different from v3 tutorials. CONTEXT marks Tailwind optional; either is fine for ~4 screens. **Do not add a component library.** |
| `crypto.randomUUID()` | a `uuid` npm package | None — `crypto.randomUUID()` is built into all target browsers and Node 24, outputs a 36-char v4 UUID that is a **valid Appwrite custom ID**. Adding `uuid` is an unnecessary dependency (PITFALLS 18: minimal deps) |
| `node-appwrite` seed script | `appwrite tables-db create-row` CLI calls in a shell script | Node script is idempotent (catch 409), typed, and reusable; shell is more brittle |
| TanStack Query persist in Phase 1 | Defer all persistence to Phase 4 | Wiring the ~15 lines now means Phase 4 is config-only; acceptable either way |

**Installation:**
```bash
npm create vite@latest careshift -- --template react-ts
cd careshift
npm install appwrite @tanstack/react-query @tanstack/react-query-persist-client \
  @tanstack/query-sync-storage-persister idb-keyval react-router zod date-fns
npm install -D typescript@5.9 vitest @testing-library/react @testing-library/jest-dom \
  jsdom @vitejs/plugin-react eslint prettier cross-env node-appwrite appwrite-cli
# optional styling:
# npm install tailwindcss @tailwindcss/vite
```

**Version verification (run before locking the plan):**
```bash
npm view appwrite version          # expect >= 26.x  (object-args SDK)
npm view node-appwrite version     # server SDK for seed script
npm view appwrite-cli version      # schema push
node --version                     # must satisfy Vite 8: ^20.19 || >=22.12
```

## Package Legitimacy Audit

Ran `gsd-tools query package-legitimacy check --ecosystem npm` for all packages on 2026-08-27.

| Package | Registry | Age | Downloads/wk | Source Repo | Verdict | Disposition |
|---------|----------|-----|--------------|-------------|---------|-------------|
| `appwrite` | npm | est. 5+ yrs | ~41k | github.com/appwrite/sdk-for-web | OK | Approved |
| `node-appwrite` | npm | est. 5+ yrs (v28 published 2026-08-14) | ~55k | github.com/appwrite/sdk-for-node | SUS (`too-new`) | Approved — flag reflects release recency only; official Appwrite org repo, healthy downloads. Pin exact version. |
| `appwrite-cli` | npm | est. 4+ yrs (v27.2.1 published 2026-08-25) | ~3.6k | github.com/appwrite/sdk-for-cli | SUS (`too-new`) | Approved — official Appwrite CLI; low downloads normal for a CLI. Pin exact version. |
| `react` / `react-dom` | npm | years | ~170M / ~162M | github.com/facebook/react | OK | Approved |
| `vite` | npm | years | ~173M | github.com/vitejs/vite | SUS (`too-new`) | Approved — false positive; v8.2.2 is days old but Vite is mainstream |
| `typescript` | npm | years | ~274M | github.com/microsoft/TypeScript | OK | Approved (pin 5.9.x, not `latest` 7.0.2) |
| `@tanstack/react-query` | npm | years | ~67M | github.com/TanStack/query | SUS (`too-new`) | Approved — false positive (frequent releases) |
| `@tanstack/react-query-persist-client` | npm | years | ~2.7M | github.com/TanStack/query | SUS (`too-new`) | Approved — same monorepo as react-query |
| `@tanstack/query-sync-storage-persister` | npm | years | ~1M | github.com/TanStack/query | SUS (`too-new`) | Approved — same monorepo |
| `react-router` | npm | years | (mainstream) | github.com/remix-run/react-router | — | Approved |
| `zod` | npm | years | ~272M | github.com/colinhacks/zod | OK | Approved |
| `date-fns` | npm | years | ~101M | github.com/date-fns/date-fns | OK | Approved |
| `vitest` | npm | years | ~96M | github.com/vitest-dev/vitest | SUS (`too-new`) | Approved — false positive |
| `@vitejs/plugin-react` | npm | years | ~84M | github.com/vitejs/vite-plugin-react | SUS (`too-new`) | Approved — false positive |
| `jsdom` | npm | years | ~97M | github.com/jsdom/jsdom | SUS (`too-new`) | Approved — false positive |
| `idb-keyval` | npm | years | ~8.5M | github.com/jakearchibald/idb-keyval | OK | Approved |
| `@testing-library/react` | npm | years | ~56M | github.com/testing-library/react-testing-library | OK | Approved |
| `vite-plugin-pwa` | npm | years | ~4.3M | github.com/vite-pwa/vite-plugin-pwa | OK | **Not installed in Phase 1** (D-05) — listed for Phase 4 |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged [SUS]:** all SUS verdicts are the `too-new` heuristic firing on (a) mainstream packages that ship very frequently (`vite`, `vitest`, `@tanstack/*`, `jsdom`, `@vitejs/plugin-react`) and (b) the official Appwrite SDKs (`node-appwrite`, `appwrite-cli`) which also release on a short cadence. All have official org repositories and established download histories. **Analyst disposition: none require a `checkpoint:human-verify` gate.** If GSD policy mandates a gate for any SUS verdict, batch all seven into one human-verify checkpoint ("confirm these are the well-known mainstream/official packages") rather than one per package. No package here was discovered via WebSearch/training-data only — every one is named in official Appwrite docs or the project's own CLAUDE.md stack table.

## Architecture Patterns

### System Architecture Diagram

```
                         ┌───────────────────────────────────────────────┐
   parent's phone A ───► │  Cloudflare Pages (static CDN, global)         │
   parent's phone B ───► │  serves dist/  — index.html, JS, CSS, icons,   │
                         │  self-hosted fonts, _redirects (/* → /index)   │  ← NO personal data here
                         └───────────────────────┬───────────────────────┘
                                                 │  loads SPA
                                                 ▼
              ┌────────────────────────────────────────────────────────────────┐
              │                   BROWSER  (React 19 SPA)                       │
              │                                                                │
              │  routes/         Login · Children · Settings(stub) · Overview(stub)
              │      │                                                         │
              │      ▼                                                         │
              │  hooks/  useSession · useChildren   (TanStack Query wrappers)  │
              │      │            │  cache ↔ persist → IndexedDB (idb-keyval)  │
              │      ▼            ▼                                            │
              │  src/api/*   auth.ts · children.ts · client.ts · map.ts · ids.ts│
              │              (THE ONLY place `import ... from "appwrite"`)      │
              │      │                                                         │
              │  src/platform/  storage · env · isStandalone (browser-only)    │
              │      │                                                         │
              │  src/schemas/   zod: ymd, childInput   (shared with DTO types) │
              └──────┼─────────────────────────────────────────────────────────┘
                     │  HTTPS  (absolute URL from VITE_APPWRITE_ENDPOINT)
                     │  session: cross-site cookie (blocked on Safari) → localStorage `cookieFallback`
                     ▼
        ┌──────────────────────────────────────────────────────────────┐
        │        Appwrite Cloud — Frankfurt region (fra.cloud...)       │
        │                                                              │
        │   Auth          createEmailPasswordSession · get · deleteSession('current')
        │                 createRecovery → email → updateRecovery       │
        │                 (SMTP: Cloud default sender)                  │
        │                                                              │
        │   Databases /   database "careshift"                          │
        │   TablesDB        children  (name, birth_date?, archived_at?) │
        │                   parents   (display_name)   × 2 seeded rows  │
        │                   year_configs (year uniq, per_child_limit,   │
        │                                 per_parent_cap) × 2026 seed   │
        │                 table-level perms: Role.users() r/c/u         │
        │                 row security: OFF                             │
        └──────────────────────────────────────────────────────────────┘
                     ▲
                     │  one-time / CI  (server API key, NEVER in client bundle)
        ┌────────────┴───────────────┐        ┌───────────────────────────────┐
        │ appwrite push tables        │        │ scripts/seed.mjs              │
        │ (appwrite.config.json)      │        │ node-appwrite: upsert parents │
        │  — schema as code (D-03)    │        │ + year_configs 2026 (15/35)  │
        └─────────────────────────────┘        └───────────────────────────────┘
```

### Recommended Project Structure

Single Vite package (no monorepo — there is no server to share code with; the `shared/` split in ARCHITECTURE.md assumed a custom API server that D-01/D-02 removed).

```
careshift/
├── appwrite.config.json        # schema-as-code: database, tables, columns, indexes, permissions (D-03)
├── .env.local                  # VITE_APPWRITE_* (gitignored)   — NEVER put the API key here
├── .env.seed                   # APPWRITE_API_KEY for scripts/   (gitignored, separate file)
├── public/
│   ├── _redirects              # "/*  /index.html  200"  — Cloudflare Pages SPA fallback
│   └── fonts/                  # self-hosted woff2 (no Google Fonts) — or use a system font stack
├── scripts/
│   └── seed.mjs                # node-appwrite; idempotent upsert of parents + year_configs
├── src/
│   ├── api/                    # ⚠ ONLY folder that imports `appwrite` (D-04)
│   │   ├── client.ts           # new Client().setEndpoint(env).setProject(env); Account + TablesDB singletons
│   │   ├── ids.ts              # newId() = crypto.randomUUID()
│   │   ├── errors.ts           # isConflict(e) → e.code === 409 ; isUnauthorized(e) → 401
│   │   ├── map.ts              # toChild(row) / toYearConfig(row) / toParent(row): Appwrite row → app DTO
│   │   ├── types.ts            # app-owned DTOs: Child, Parent, YearConfig, Session  (NOT Models.Row)
│   │   ├── auth.ts             # login, logout, getCurrentUser, requestPasswordReset, completePasswordReset
│   │   ├── children.ts         # listChildren, createChild, updateChild, archiveChild, restoreChild
│   │   └── config.ts           # getYearConfig(year), listParents  (read-only in P1; Phase 3 adds writes)
│   ├── hooks/                  # thin TanStack Query wrappers (disposable)
│   │   ├── useSession.ts
│   │   └── useChildren.ts
│   ├── schemas/                # zod; z.infer feeds src/api/types.ts
│   │   ├── date.ts             # ymd string schema + isValidYmd()  (TZ-safe, UTC-based)
│   │   └── child.ts            # childInput, childPatch
│   ├── platform/               # browser-only APIs behind a seam (D-06)
│   │   ├── env.ts              # typed import.meta.env access + fail-fast if missing
│   │   └── standalone.ts       # display-mode / navigator.standalone detection (used lightly in P1)
│   ├── routes/
│   │   ├── Login.tsx
│   │   ├── RecoveryReset.tsx   # reads ?userId & ?secret from the recovery email link
│   │   ├── Children.tsx        # add / rename / set-clear birthdate / archive / restore / list
│   │   ├── Settings.tsx        # placeholder (Phase 3 owns CONF-01..04)
│   │   └── Overview.tsx        # placeholder (Phase 3 owns QUOTA-*)
│   ├── components/             # presentational only — no `appwrite`, no query hooks
│   ├── lib/queryClient.ts      # QueryClient + persist wiring (thin)
│   ├── App.tsx                 # router + auth gate (redirect to /login when getCurrentUser() throws 401)
│   └── main.tsx
└── vite.config.ts
```

### Pattern 1: The `src/api/` seam — object-argument Appwrite SDK

**What:** All Appwrite access is plain async functions returning app-owned DTOs. Components/hooks never import `appwrite`.
**When to use:** every backend call, always.
**Example:**
```ts
// src/api/client.ts
// Source: appwrite.io/docs/references/cloud/client-web + quick-start (verified 2026-08-27)
import { Client, Account, TablesDB } from 'appwrite';
import { env } from '../platform/env';

const client = new Client()
  .setEndpoint(env.APPWRITE_ENDPOINT)   // e.g. https://fra.cloud.appwrite.io/v1
  .setProject(env.APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const tablesDB = new TablesDB(client);
export const DB = env.APPWRITE_DATABASE_ID;
```
```ts
// src/api/auth.ts  — NOTE: object args (SDK >= v19). Positional args are deprecated.
import { account } from './client';
import { isUnauthorized } from './errors';

export async function login(email: string, password: string) {
  return account.createEmailPasswordSession({ email, password }); // concurrent sessions: do NOT deleteSessions first
}
export async function logout() {
  await account.deleteSession({ sessionId: 'current' });          // ends THIS device only (D-09)
}
export async function getCurrentUser() {
  try { return await account.get(); }
  catch (e) { if (isUnauthorized(e)) return null; throw e; }      // 401 => no session
}
export async function requestPasswordReset(email: string) {
  return account.createRecovery({ email, url: `${env.APP_ORIGIN}/reset` }); // url host must be a registered platform
}
export async function completePasswordReset(userId: string, secret: string, password: string) {
  return account.updateRecovery({ userId, secret, password });     // 3 params in current web SDK
}
```
```ts
// src/api/children.ts
import { Query } from 'appwrite';
import { tablesDB, DB } from './client';
import { newId } from './ids';
import { isConflict } from './errors';
import { toChild } from './map';

export async function listChildren() {
  const res = await tablesDB.listRows({
    databaseId: DB, tableId: 'children',
    queries: [Query.orderAsc('name'), Query.limit(200)],
  });
  return res.rows.map(toChild);            // TablesDB list response is { total, rows }
}

export async function createChild(input: { name: string; birthDate: string | null }) {
  const rowId = newId();                    // crypto.randomUUID() — 36-char v4 UUID, valid Appwrite ID
  try {
    const row = await tablesDB.createRow({
      databaseId: DB, tableId: 'children', rowId,
      data: { name: input.name, birth_date: input.birthDate, archived_at: null },
    });
    return toChild(row);
  } catch (e) {
    if (isConflict(e)) {                    // 409 => retried create already succeeded (PITFALLS 11)
      const row = await tablesDB.getRow({ databaseId: DB, tableId: 'children', rowId });
      return toChild(row);
    }
    throw e;
  }
}

export const archiveChild = (id: string) =>
  tablesDB.updateRow({ databaseId: DB, tableId: 'children', rowId: id, data: { archived_at: todayYmd() } }).then(toChild);
export const restoreChild = (id: string) =>
  tablesDB.updateRow({ databaseId: DB, tableId: 'children', rowId: id, data: { archived_at: null } }).then(toChild);
```

### Pattern 2: Date-only as a TZ-safe `"YYYY-MM-DD"` string (D-11, PITFALLS 2)

**What:** Dates are strings end-to-end. Never a `Date`, never Appwrite `datetime`.
**Example:**
```ts
// src/schemas/date.ts
import { z } from 'zod';

/** TZ-safe: only integer parts + UTC round-trip; no local Date construction. */
export function isValidYmd(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}
export const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(isValidYmd, 'Not a real calendar date');   // rejects 2026-02-29, 2026-13-01

// src/api/dates.ts  — "today" in the PARENT's local zone, NOT UTC
export function todayYmd(): string {
  const n = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`; // never .toISOString().slice(0,10)
}
```

### Pattern 3: DTO mapping — Appwrite row → app type

```ts
// src/api/map.ts
import type { Child } from './types';
export function toChild(row: any): Child {
  return {
    id: row.$id,
    name: row.name,
    birthDate: row.birth_date ?? null,       // "YYYY-MM-DD" | null
    archivedAt: row.archived_at ?? null,
    createdAt: row.$createdAt,               // ISO string, server-maintained (D-13)
    updatedAt: row.$updatedAt,               // ISO string — future stale-edit guard compares this
  };
}
```
```ts
// src/api/types.ts  (app-owned; do NOT export Appwrite Models.* to the rest of the app)
export interface Child { id: string; name: string; birthDate: string | null; archivedAt: string | null; createdAt: string; updatedAt: string; }
export interface Parent { id: string; displayName: string; }
export interface YearConfig { year: number; perChildLimit: number; perParentCap: number; }
```

### Pattern 4: `appwrite.config.json` schema-as-code

**What:** `appwrite init project` (CLI) generates it; edit and `appwrite push tables` applies it. The CLI diffs local vs remote and updates columns in place where possible.
**Example (shape — confirm exact keys against what `appwrite init` emits):**
```jsonc
{
  "projectId": "<PROJECT_ID>",
  "endpoint": "https://fra.cloud.appwrite.io/v1",
  "tablesDB": [ { "$id": "careshift", "name": "careshift", "enabled": true } ],
  "tables": [
    {
      "$id": "children",
      "databaseId": "careshift",
      "name": "children",
      "$permissions": ["read(\"users\")", "create(\"users\")", "update(\"users\")"],  // no delete: soft-delete only (D-16)
      "rowSecurity": false,
      "columns": [
        { "key": "name",        "type": "string",  "size": 100, "required": true  },
        { "key": "birth_date",  "type": "string",  "size": 10,  "required": false },   // "YYYY-MM-DD" | null (D-18)
        { "key": "archived_at", "type": "string",  "size": 10,  "required": false }    // "YYYY-MM-DD" | null (D-16)
      ],
      "indexes": []
    },
    {
      "$id": "parents",
      "databaseId": "careshift",
      "name": "parents",
      "$permissions": ["read(\"users\")"],   // seeded + read-only in P1; Phase 3 may add update for rename
      "rowSecurity": false,
      "columns": [ { "key": "display_name", "type": "string", "size": 100, "required": true } ],
      "indexes": []
    },
    {
      "$id": "year_configs",
      "databaseId": "careshift",
      "name": "year_configs",
      "$permissions": ["read(\"users\")"],   // seeded; Phase 3 adds create/update for CONF-01..04
      "rowSecurity": false,
      "columns": [
        { "key": "year",            "type": "integer", "required": true },
        { "key": "per_child_limit", "type": "integer", "required": true },
        { "key": "per_parent_cap",  "type": "integer", "required": true }
      ],
      "indexes": [ { "key": "uniq_year", "type": "unique", "columns": ["year"] } ]   // D-14: one row per year
    }
  ]
}
```

### Pattern 5: Idempotent seed script (no CLI data command exists)

```js
// scripts/seed.mjs  — run once (or in CI). Uses a SERVER API key; never bundled.
import { Client, TablesDB } from 'node-appwrite';
const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);          // Databases scope
const db = new TablesDB(client);
const DB = process.env.APPWRITE_DATABASE_ID;

const upsert = async (tableId, rowId, data) => {
  try { await db.createRow({ databaseId: DB, tableId, rowId, data }); console.log('created', tableId, rowId); }
  catch (e) { if (e.code === 409) console.log('exists', tableId, rowId); else throw e; }
};

await upsert('parents', 'parent-a', { display_name: 'Parent A' });   // stable IDs — Phase 2 entries reference these (D-15)
await upsert('parents', 'parent-b', { display_name: 'Parent B' });
await upsert('year_configs', 'yc-2026', { year: 2026, per_child_limit: 15, per_parent_cap: 35 }); // D-14
```

### Anti-Patterns to Avoid
- **Positional SDK args** (`account.createEmailPasswordSession(email, password)`) — deprecated since web SDK v19; every old tutorial uses it. Use the options object.
- **`databases.createDocument(...)`** — the service is `TablesDB` and the method is `createRow` in the 1.8-era SDK. `Databases`/`createDocument` may still alias but docs and types now lead with TablesDB.
- **`ID.unique()` for creates** — D-12 requires a client UUID as `rowId` so a retried create is a 409 no-op, not a duplicate.
- **Appwrite `datetime` column for calendar dates** — it is a full ISO timestamp; storing "2026-01-01" round-trips through UTC and can shift a day (PITFALLS 2). Use `string` size 10.
- **`account.deleteSessions()` on login or logout** — that kills the other parent's phone (PITFALLS 17). Logout uses `deleteSession({ sessionId: 'current' })`.
- **`new Date("2026-01-01")` / `.toISOString().slice(0,10)`** — UTC-parsed; off-by-one near midnight. Use integer-part helpers.
- **Importing `appwrite` outside `src/api/`** — breaks the D-04 portability seam.
- **`vite-plugin-pwa` / any `sw.js` in Phase 1** — D-05 defers all service-worker work to Phase 4 so the precached shell is the finished one.
- **Any `15` or `35` literal in `src/`** — PITFALLS 5; read `year_configs`. (No read surface in P1, but the constant must not appear.)
- **Google Fonts `<link>` / analytics snippet / Sentry** — PITFALLS 18 / D-20. Self-host fonts or use a system stack.
- **API key in `.env.local` / any `VITE_` var** — anything `VITE_`-prefixed is inlined into the public bundle. The seed key lives in a separate gitignored file used only by `scripts/`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Auth, password hashing, login rate-limit, recovery tokens | Custom JWT / bcrypt / reset-token table | Appwrite Account API (`createEmailPasswordSession`, `createRecovery`/`updateRecovery`) | Argon2, abuse protection, 1-hour token expiry, email send all built in `[CITED: appwrite.io/docs/products/auth]` |
| Concurrent multi-device sessions | Custom device/refresh-token table | Appwrite sessions (default 10 per user, individually revocable) | Native; `deleteSession('current')` vs `deleteSessions()` `[CITED: appwrite.io/docs/products/auth/security]` |
| Unique document IDs / idempotency keys | `uuid` npm package, nanoid, server autoincrement | `crypto.randomUUID()` | Built into browsers + Node 24; 36-char v4 is a valid Appwrite custom ID; zero deps |
| Schema migrations | Hand-written migration runner, console clickops | `appwrite.config.json` + `appwrite push tables` | Diffs and updates in place; reviewable in git (D-03) `[CITED: appwrite.io/docs/tooling/command-line]` |
| Server-state fetching / caching / retry / dedupe | `useEffect` + `useState` fetch soup | TanStack Query | Also the Phase 4 offline-view hydration path |
| Date-string validation | A date parser | zod regex + `isValidYmd()` UTC round-trip | ~8 lines, TZ-safe, no library edge cases |
| SPA deep-link fallback | Custom 404 handler / hash routing hacks | Cloudflare Pages auto-SPA + `public/_redirects` `/* /index.html 200` | Pages treats a build with no top-level `404.html` as an SPA `[CITED: developers.cloudflare.com]` |
| "Is the user logged in?" | Reading `localStorage` directly | `account.get()` → 401 means no session | The SDK owns the token format (cookie or `cookieFallback`) |

**Key insight:** Phase 1 is almost entirely wiring managed services correctly. The only original code is the `src/api/` seam, the date helpers, and ~4 screens. Every place you feel like writing infrastructure (tokens, IDs, migrations, fetch plumbing) is a place the stack already solves it.

## Runtime State Inventory

Greenfield repository — Phase 1 *creates* the runtime state that later rename/refactor phases would inventory. Captured here so later phases know what exists:

| Category | Items Created In Phase 1 | Action Required Later |
|----------|--------------------------|------------------------|
| Stored data | Appwrite tables `children`, `parents` (rows `parent-a`/`parent-b`), `year_configs` (row `yc-2026`). Table IDs and the two parent row IDs are **referenced by Phase 2 `entries`** — do not rename. | Any future rename = data migration |
| Live service config | Appwrite Cloud project: region **Frankfurt (immutable after creation)**; Auth settings (session length, password policy); **Web platform allow-list** (`localhost`, `*.pages.dev`, custom domain); SMTP sender. None of this is in git — document it in the plan / a `docs/appwrite-console.md`. | Re-enter manually if the project is recreated |
| OS-registered state | None | — |
| Secrets / env vars | Client: `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `VITE_APPWRITE_DATABASE_ID` (in Cloudflare Pages env, Production + Preview). Server: `APPWRITE_API_KEY` (local `.env.seed` + optionally a CI secret) — **Databases scope only**, never client-side. | Rotate API key after seeding if it was shared |
| Build artifacts | `dist/` (Cloudflare Pages output); `node_modules/`; `appwrite.config.json` (committed) | — |

## Common Pitfalls

### Pitfall 1: SDK positional args (every old tutorial) vs current object args
**What goes wrong:** Copy-pasted `account.createEmailPasswordSession(email, password)` still "works" (deprecated shim) but IDE shows deprecation, and `tablesDB.createRow(DB, 'children', id, data)` may throw or misbind in `appwrite@26`.
**Why:** The object-args change landed in web SDK **v19** (2025-09); the entire pre-2025 corpus of blog posts and Stack Overflow uses positional.
**How to avoid:** Always `{ databaseId, tableId, rowId, data }`. Lint against positional if a plugin exists; otherwise code-review each call site.
**Warning signs:** Any SDK call with 2+ bare positional arguments.

### Pitfall 2: Session silently not persisting (Safari / iOS)
**What goes wrong:** Login works, reload → logged out. On Appwrite Cloud without a custom endpoint domain, the session cookie is set for `fra.cloud.appwrite.io` and is **cross-site** relative to the `*.pages.dev` app → Safari/Brave/iOS block it. The SDK then relies on a `cookieFallback` value in `localStorage`.
**Why:** Third-party cookie blocking; devs test on Chrome desktop where it "works".
**How to avoid (Phase 1):** Rely on the `localStorage` fallback (SDK does this automatically). Verify on a real iPhone Safari. Do **not** clear `localStorage` on load. Register the exact app origin as a Web platform.
**Real fix (deferred):** put a custom domain on the Appwrite endpoint so the cookie is first-party. Note as a Phase 4 candidate alongside iOS storage eviction (PITFALLS 14).
**Warning signs:** works in one browser not another; `getCurrentUser()` returns null after reload only on iOS.

### Pitfall 3: CORS blocks every call — missing Web platform
**What goes wrong:** All SDK requests fail with a CORS error the moment the app runs from `localhost:5173` or `*.pages.dev`.
**Why:** Appwrite rejects requests whose `Origin` is not a registered platform.
**How to avoid:** In the Appwrite console → project → add **Web platform** for `localhost`, for the `*.pages.dev` preview domain, and for any custom domain. Do this before the first `npm run dev`.
**Warning signs:** `Failed to fetch` / CORS in console with a 200-less network entry.

### Pitfall 4: Recovery email undeliverable / in spam
**What goes wrong:** `createRecovery` returns 201 but the email never arrives (or lands in spam) — the household can't reset a forgotten password (ACCT-04).
**Why:** Appwrite Cloud's **default shared SMTP sender** has mediocre deliverability and cannot be templated.
**How to avoid (Phase 1):** Accept the default sender for MVP (D-08) but **test end-to-end**: trigger a reset to the real account address, confirm receipt, complete `updateRecovery`, log in on both phones. Document the result.
**Deferred fallback:** configure a custom SMTP provider (Auth → SMTP) if the default proves unreliable (CONTEXT Deferred Ideas).
**Warning signs:** no email within 2 minutes; email in spam; `updateRecovery` "invalid token" (expired — 1h limit).

### Pitfall 5: Timestamps instead of date-only (PITFALLS 2 / D-11)
**What goes wrong:** `children.birth_date` stored as `datetime` → "2018-06-14" becomes `2018-06-13T...` under a non-EU server/test TZ; Phase 2/3 date math then drifts at year boundaries.
**How to avoid:** `string` column size 10; zod `ymd` schema; the TZ test (below). Establish the pattern now so Phase 2 `entries.start_date`/`end_date` inherit it.
**Warning signs:** `type: "datetime"` in `appwrite.config.json`; `.toISOString()` anywhere in date code.

### Pitfall 6: Hard-coded 15 / 35 (PITFALLS 5 / D-14)
**What goes wrong:** A `const PER_CHILD = 15` slips into a helper "just for now"; 2027 law change becomes an emergency deploy; or a single mutable limits row rewrites history.
**How to avoid:** `year_configs` table, seeded, keyed by `year` with a unique index. No literal `15`/`35` in `src/`. Add a Vitest test that greps the source tree for `\b(15|35)\b` in limit context, or an ESLint `no-restricted-syntax` rule.
**Warning signs:** any numeric quota literal; a `settings` singleton with a `limit` column.

### Pitfall 7: Duplicate children from a retried create (PITFALLS 11 / D-12)
**What goes wrong:** Flaky network → user taps "Add" twice or the SDK retries → two identical child rows → Phase 3 counts double.
**How to avoid:** `rowId = crypto.randomUUID()` generated **before** the call; treat a 409 as success (fetch and return the existing row).
**Warning signs:** `ID.unique()` in `createChild`; no 409 handling.

### Pitfall 8: Logout nukes the other device (PITFALLS 17 / D-09)
**What goes wrong:** "Sign out" calls `deleteSessions()` → the other parent's phone is logged out too.
**How to avoid:** `deleteSession({ sessionId: 'current' })`. "Sign out all devices" is explicitly deferred.

### Pitfall 9: API key leaks into the client bundle (PITFALLS 18)
**What goes wrong:** Putting `APPWRITE_API_KEY` in `.env.local` as `VITE_APPWRITE_API_KEY` → Vite inlines it into `dist/` → anyone can read/write all data.
**How to avoid:** The key is used **only** by `scripts/seed.mjs` via a non-`VITE_` env var from a separate gitignored file. The client uses only endpoint + project ID (safe to ship). Consider deleting/rotating the key after seeding.

### Pitfall 10: Vite 8 build fails on Cloudflare's default Node
**What goes wrong:** Pages build image ships an older Node; Vite 8 needs `^20.19 || >=22.12`.
**How to avoid:** Set `NODE_VERSION` env var (e.g. `22` or `24`) in Pages, or commit `.nvmrc`.
**Warning signs:** build log "Vite requires Node.js version..." or a syntax error in a dependency.

### Pitfall 11: `_redirects` in the repo root, not `public/`
**What goes wrong:** Deep links (`/children`) 404 on refresh because the fallback file never reached `dist/`.
**How to avoid:** Put `_redirects` in `public/` so Vite copies it to `dist/`. Content: `/*  /index.html  200`.

## Code Examples

(See Architecture Patterns above for `client.ts`, `auth.ts`, `children.ts`, `date.ts`, `map.ts`, `seed.mjs`, `appwrite.config.json`.)

### Auth gate in the router
```tsx
// src/App.tsx (sketch)
// Source: TanStack Query + react-router standard pattern
function RequireSession({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useQuery({ queryKey: ['session'], queryFn: getCurrentUser });
  if (isLoading) return <SplashScreen />;
  if (!data) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
```

### Recovery reset route reads the email link params
```tsx
// src/routes/RecoveryReset.tsx
// Appwrite emails: <url>?userId=...&secret=...&expire=...
const [params] = useSearchParams();
const userId = params.get('userId')!;
const secret = params.get('secret')!;
// on submit: completePasswordReset(userId, secret, newPassword) -> then navigate to /login
```

### Vitest config + the timezone test
```ts
// package.json scripts
// "test":    "vitest run",
// "test:tz": "cross-env TZ=America/Los_Angeles vitest run src/schemas src/api/dates.test.ts"
```
```ts
// src/schemas/date.test.ts
import { isValidYmd } from './date';
import { todayYmd } from '../api/dates';

test('rejects non-real dates regardless of TZ', () => {
  expect(isValidYmd('2026-02-29')).toBe(false);  // 2026 not a leap year
  expect(isValidYmd('2026-13-01')).toBe(false);
  expect(isValidYmd('2026-01-01')).toBe(true);
});
test('todayYmd uses local calendar parts, never UTC slice', () => {
  // under TZ=America/Los_Angeles at 2026-01-01 15:00 local, must be "2026-01-01" not "2026-01-02"
  expect(todayYmd()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `databases.createDocument(dbId, colId, ID.unique(), data)` (positional, Databases API) | `tablesDB.createRow({ databaseId, tableId, rowId, data })` (object args, TablesDB) | Web SDK v19 (2025-09) object args; TablesDB rename ~Appwrite 1.8 (2026) | All online tutorials are stale; use official docs / SDK types only |
| `createEmailSession` | `createEmailPasswordSession` | Appwrite 14 (2024) | Older name gone |
| `appwrite.json` + `appwrite deploy collection` | `appwrite.config.json` + `appwrite push tables` (multi-file via `includes`, CLI 20+) | CLI rewrite 2024–2025 | Use `appwrite init project` to generate the file rather than authoring by hand |
| Supabase + custom Hono/SQLite API (this project's own STACK.md / ARCHITECTURE.md / CLAUDE.md) | Appwrite Cloud, no custom backend | Project decision D-01/D-02 (2026-08-27) | Ignore all Supabase/RLS/keep-alive-cron content in the research docs and CLAUDE.md stack table |
| `moment.js` | `date-fns` 4 / native | long ago | Already in stack |

**Deprecated / do not use:**
- Positional SDK arguments (deprecated, will be removed).
- `vite-plugin-pwa` in Phase 1 (correct tool, wrong phase — D-05).
- TypeScript `7.0.2` as `latest` — usable but pin `5.9.x` until the lint/build plugin ecosystem confirms support.
- `create-react-app` — unmaintained.

## Project Constraints (from CLAUDE.md)

CLAUDE.md's **"Technology Stack" / "TL;DR" tables are STALE** (they describe Supabase + a custom API + keep-alive cron). Per CONTEXT D-01/D-02 and PROJECT.md, trust Appwrite. The still-valid CLAUDE.md directives:

- **GSD Workflow Enforcement:** no direct repo edits outside a GSD command (Edit/Write must come through a GSD workflow).
- **Platform:** pure static SPA, **no SSR**; call backend over **absolute HTTPS URLs from env vars**; isolate browser-only APIs behind a **`platform/` module**.
- **Data residency:** kids' data is GDPR Art. 9 — backend **EU-hosted (Appwrite Cloud Frankfurt)**.
- **Data:** shared server-side data behind **one shared login**; single household, two parents; no multi-tenant auth.
- **Legal numbers:** day limits + per-parent cap **configurable and stored per calendar year**; app gives no legal advice.
- **Dates:** store dates **as dates, never timestamps**; derive quota counts on read.
- **Frontend stack (still current):** React 19 + Vite + TanStack Query + zod + date-fns; TypeScript; Vitest + Testing Library + Playwright; ESLint 9 flat + Prettier; Tailwind optional.
- **Capacitor-ready from day 1:** static `dist/`, absolute API URLs from `VITE_*` env, feature-detect `display-mode: standalone`, keep browser-only APIs in one wrapper module.
- **What NOT to use:** Next/Remix/SSR, Redux/MobX, CRA, hand-written service worker, PouchDB/RxDB at MVP, moment.js, Ionic UI kit, Vercel Hobby, paid auth providers.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `appwrite.config.json` key names (`tablesDB`, `tables`, `columns`, `rowSecurity`, `$permissions`, index `columns`) match what `appwrite init project` emits in CLI 27.x | Pattern 4 | Schema push fails; fix by running `appwrite init` + `appwrite pull` first and editing the generated file (low cost — the CLI is the source of truth) |
| A2 | `account.updateRecovery` takes 3 params `{ userId, secret, password }` (no `passwordAgain`) in web SDK 26.x | auth.ts | Runtime "param not optional" error; add `passwordAgain`. Confirm against installed SDK types |
| A3 | `TablesDB` list response field is `rows` (and `total`) in web SDK 26.x | children.ts | `.map` on undefined; use `.documents` if legacy. (Search-confirmed `rows`, MEDIUM) |
| A4 | `crypto.randomUUID()` output (lowercase hex + hyphens, 36 chars) is accepted as an Appwrite custom `rowId` | ids.ts, D-12 | Create throws "invalid ID"; unlikely — matches documented rules (a-z 0-9 `-`, ≤36, no leading special) |
| A5 | Appwrite Cloud default SMTP sender can deliver a recovery email to an arbitrary external address for a Free-tier project | Pitfall 4 | ACCT-04 not demonstrable; mitigation = custom SMTP (already a documented deferred fallback) |
| A6 | Appwrite Cloud Free tier allows creating the project in the Frankfurt region (one source said region pick is a Pro feature; Frankfurt is also the default/only beta region) | setup | If Free is pinned to a default region, confirm that default is Frankfurt before proceeding — **blocker if not** |
| A7 | Default Appwrite session length is ~1 year and configurable in Auth → Security (D-10 relies on this) | Pitfall 2 / D-10 | Sessions expire sooner than expected → parents re-login; adjust the console setting |
| A8 | Cloudflare Pages treats a Vite build with no top-level `404.html` as an SPA and serves `index.html` for unknown paths (belt-and-braces `_redirects` still recommended) | deploy | Deep-link 404s; `_redirects` covers it |
| A9 | TypeScript 5.9.x is the safer pin than 7.0.2 for the Vite 8 / ESLint 10 / Vitest 4 toolchain in 2026-08 | Standard Stack | Minor; 7.0.2 may be fine. Plan should try 5.9 first |
| A10 | `react-router` v8 (`8.3.0`) declarative/`createBrowserRouter` API is stable for a 4-route SPA | Standard Stack | Fall back to `7.18.2` (`version-7` tag) |
| A11 | `node-appwrite` v28 `TablesDB.createRow` uses the same object-arg shape as the web SDK | seed.mjs | Adjust to positional/`createDocument` if the Node SDK lags; low cost |

**These assumptions should be confirmed during planning** — most are cheap to verify by running `appwrite init` and reading the installed SDK's TypeScript definitions (`node_modules/appwrite/types/`).

## Open Questions

1. **Frankfurt region on the Free tier (A6).**
   - What we know: Appwrite Cloud began as Frankfurt-only; the Network GA added region choice, described in one source as a Pro capability.
   - What's unclear: whether a new Free project can be explicitly placed in / defaults to Frankfurt.
   - Recommendation: first plan task = create the project and verify the endpoint is `fra.cloud.appwrite.io`; if Free forces another region, this is a **blocker** to escalate (data residency is non-negotiable, D-20).

2. **Account provisioning method (D-07 says console).**
   - What we know: D-07 mandates one-time console creation, no signup UI.
   - What's unclear: whether the plan should also script it (`node-appwrite` `users.create`) for reproducibility against a fresh project.
   - Recommendation: console for the real account; optionally add a commented `users.create` block in `seed.mjs` for disaster recovery, not run by default.

3. **Does `appwrite push` also manage Auth security settings (session length, password policy) or only tables/functions/buckets/teams/topics?**
   - What we know: `push` covers functions, tables, buckets, teams, topics — Auth settings not listed.
   - Recommendation: treat Auth console settings as manual; document them in `docs/appwrite-console.md` as part of the phase deliverable.

4. **Query cache persistence in Phase 1 — worth it now?**
   - Recommendation: wire the thin version (it is ~15 lines and de-risks Phase 4), but acceptable to defer if the plan is tight. Not a blocker either way.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vite 8 build/dev, seed script | ✓ | v24.13.0 (satisfies `^20.19 || >=22.12`) | — |
| npm | package install | ✓ | 11.6.2 | — |
| git | repo, Cloudflare push-to-deploy | ✓ | 2.34.1 | — |
| `appwrite-cli` | `appwrite push tables` (schema) | ✗ (install `-D` or `npx`) | 27.2.1 | manual console table creation (violates D-03 — avoid) |
| Appwrite Cloud account | backend (Auth + DB), Frankfurt project | ✗ (human must create) | — | none — **blocking prerequisite** |
| Cloudflare account | Pages static hosting | ✗ (human must create) | — | any static host (Netlify) as fallback, but CLAUDE.md prefers Pages |
| Real iPhone (Safari) | verify session persistence + recovery on iOS | ✗ (per STATE.md, secure before Phase 4) | — | test desktop Safari now; full iOS pass deferred to Phase 4 |
| `wrangler` | optional Pages CLI deploy/preview | ✗ | — | GitHub → Pages push-to-deploy (no CLI needed) |

**Missing dependencies with no fallback (blocking — must be resolved in an early plan task or as a human checkpoint):**
- Appwrite Cloud account + a Frankfurt-region project (Auth + Databases enabled).
- A server **API key** (Databases scope) for the seed script.
- Cloudflare account with the repo connected as a Pages project + `VITE_APPWRITE_*` env vars set (Production + Preview) + `NODE_VERSION`.
- The shared email/password account created once in the Appwrite console, with a strong password (see Security Domain).

**Missing dependencies with fallback:**
- `appwrite-cli`, `wrangler` — install on demand / use push-to-deploy.

## Security Domain

`security_enforcement: true`, ASVS L1, block-on: high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Appwrite Account API (Argon2 hashing, built-in login rate-limit ~10/60min per email+URL). Enable **password dictionary** (top-10k) and **min length ≥ 12** in Auth → Security. The shared password must be strong (it guards GDPR Art. 9 data) and shared out-of-band. |
| V3 Session Management | yes | Appwrite sessions; **concurrent, individually revocable** (D-09). Set session length deliberately in the console (D-10). Logout = `deleteSession('current')`. Session token lives in a cross-site cookie or `localStorage` fallback — **XSS is the main theft vector**, so V5/dependency-minimalism matters. "Sign out all devices" deferred (documented). |
| V4 Access Control | yes | Table-level permissions grant `Role.users()` only; `anon`/guest role gets nothing; row security OFF (single account). The public bundle ships only endpoint + project ID — neither grants data access without a session. Server API key is Databases-scoped, non-`VITE_`, gitignored, rotate after seed. |
| V5 Input Validation | yes | zod on every form field: child `name` `.trim().min(1).max(100)`; `birth_date` via `ymd` schema (regex + real-calendar-date). Appwrite column `size`/`required` as a second layer. Recovery route: treat `userId`/`secret` from the URL as untrusted, pass straight to `updateRecovery` (Appwrite validates), never `eval`/render them. |
| V6 Cryptography | yes (delegated) | None hand-rolled. TLS to `fra.cloud.appwrite.io`. `crypto.randomUUID()` for IDs (not security-sensitive but uses the platform CSPRNG). Password hashing is Appwrite's (Argon2). |
| V7 Error Handling / Logging | partial | No error-tracking service that captures request bodies (PITFALLS 18 / D-20). Do not `console.log` full row data or the session object in production. |
| V9 Communications | yes | HTTPS everywhere (Pages + Appwrite are HTTPS-only). Consider a `public/_headers` file on Pages: `Strict-Transport-Security`, a minimal `Content-Security-Policy` (`default-src 'self'`; `connect-src 'self' https://fra.cloud.appwrite.io`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. |
| V5.3 Output Encoding | yes | React escapes by default. **No `dangerouslySetInnerHTML`.** Child names are user input rendered as text only. |
| V8 Data Protection | yes | Data minimization: store only `name`, optional `birth_date`, `archived_at` for children; `display_name` for parents. EU region. No third-party fonts/analytics/CDN for data. |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS steals the `localStorage` session token | Spoofing / Elevation | Minimal dependency list (PITFALLS 18); no `dangerouslySetInnerHTML`; CSP header; React default escaping; audit every new dep |
| Credential stuffing / brute force on the one shared account | Spoofing | Appwrite built-in login rate-limit (~10/60min); strong shared password; password dictionary check; monitor `listSessions()` |
| API key committed to git or inlined via `VITE_` prefix | Information Disclosure / Elevation | Separate `.env.seed` (gitignored), non-`VITE_` name, `.gitignore` check in CI, rotate key post-seed |
| Recovery link intercepted / replayed | Spoofing | Appwrite token 1-hour expiry, single-use; HTTPS redirect URL; recovery URL host must be a registered platform |
| CORS misconfig → open API from any origin, or blocked legit app | Tampering / DoS | Register exactly the needed Web platforms (`localhost`, `*.pages.dev`, custom domain) — no wildcards beyond the Pages preview pattern |
| Cross-year / off-by-one date via timestamp storage feeding Phase 2/3 | Tampering (data integrity) | `string` date columns + `isValidYmd` + `TZ=America/Los_Angeles` test (PITFALLS 2) |
| Sick-day data egress to a non-EU third party | Information Disclosure | Appwrite Frankfurt only; self-host fonts; no analytics/Sentry; Cloudflare serves only the no-PII static bundle (document this in the GDPR checklist) |
| Retried create → duplicate row → later quota inflation | Tampering | Client UUID `rowId` + 409-as-success (D-12) |
| Logout logs out the co-parent | Denial of Service (usability) | `deleteSession('current')`, never `deleteSessions()` |

### GDPR Art. 9 / EU-residency checklist for Phase 1 (D-20)

- [ ] Appwrite project region = Frankfurt; endpoint `https://fra.cloud.appwrite.io/v1` (verify, A6).
- [ ] No analytics library, no `gtag`, no Plausible/PostHog, no Sentry/error-tracking.
- [ ] Fonts: system font stack **or** self-hosted `woff2` in `public/fonts/` — no `fonts.googleapis.com` `<link>`.
- [ ] Dependency list stays minimal; every add is justified against PITFALLS 18.
- [ ] `connect-src` CSP limited to `'self'` + the Appwrite endpoint.
- [ ] Sick-day/child data never sent to Cloudflare (only static assets are hosted there; API calls go browser → Appwrite directly).
- [ ] Server API key: gitignored, non-`VITE_`, Databases scope only, rotate after seeding.
- [ ] Every table query is written account-scoped in intent (single account today, but no "read all" without a session).
- [ ] A short privacy note in the app/README even though it is a private household app.

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ACCT-01 | Two parents sign in to one shared account with email + password | One account provisioned in console (D-07); `account.createEmailPasswordSession({email,password})`; concurrent sessions native (default 10/user) — signing in on phone B does not touch phone A |
| ACCT-02 | Session persists across app restarts on each device | SDK persists session (cross-site cookie → `localStorage` `cookieFallback`); `getCurrentUser()` = `account.get()` on load; set session length in Auth → Security (D-10). iOS eviction risk noted → Phase 4 |
| ACCT-03 | Both devices see the same data; a change on one appears on the other after sync | Single Appwrite database; `children` table read by both; TanStack Query refetch on focus/mount surfaces the other device's writes |
| ACCT-04 | One recovery email resets a lost password | Account login email = recovery email (D-08); `createRecovery({email, url})` → email → `/reset` route → `updateRecovery({userId, secret, password})`; **test deliverability** (Pitfall 4); custom SMTP deferred fallback |
| ACCT-05 | Sign out from any screen | `logout()` = `account.deleteSession({sessionId:'current'})` wired to a control in the app shell/header; ends only this device (D-09); invalidate the `['session']` query |
| CHILD-01 | Add a child with a name | `createChild` → `tablesDB.createRow` with client UUID `rowId`; `name` zod `.trim().min(1).max(100)` |
| CHILD-02 | Optionally record a birthdate | `birth_date` nullable `string(10)`; `ymd` zod schema; inert in v1 (D-18) |
| CHILD-03 | Edit a child's name and birthdate | `updateChild` → `tablesDB.updateRow`; rename reflected by ID reference (D-19); birthdate add/change/clear (set `null`) |
| CHILD-04 | Remove a child, past entries remain | Soft delete: `archiveChild` sets `archived_at = todayYmd()` (D-16); row persists; no delete permission on the table |
| CHILD-05 | See the list of children | `listChildren` → `listRows` with `Query.orderAsc('name')`, `Query.limit(200)`; active list filters `archived_at == null`; separate "Archived" section with restore (D-17) |

## Validation Architecture

Skipped — `workflow.nyquist_validation` is `false` in `.planning/config.json`. (Testing guidance is still included: Vitest for `isValidYmd`/`todayYmd` under default and `TZ=America/Los_Angeles`, plus `src/api/map.ts` mappers; component tests for the login form and children list with the `appwrite` module mocked.)

## Sources

### Primary (verified this session)
- npm registry via `npm view <pkg> version` / `dist-tags` / `engines` — 2026-08-27 — all version numbers, Node engine for Vite 8
- `gsd-tools query package-legitimacy check --ecosystem npm` — 2026-08-27 — verdicts in the audit table
- Local toolchain probe (`node`, `npm`, `git` versions; `appwrite`/`wrangler` absent)

### Secondary (official docs, fetched this session — MEDIUM)
- https://appwrite.io/docs/references/cloud/client-web/account — `createEmailPasswordSession`, `get`, `deleteSession('current')`, `deleteSessions`, `listSessions`, `createRecovery`, `updateRecovery` signatures, rate limits, session limit (10/user)
- https://appwrite.io/docs/references/cloud/client-web/tablesDB — `createRow`/`getRow`/`listRows`/`updateRow`/`deleteRow` object-arg signatures, custom `rowId` rules, `$id`/`$createdAt`/`$updatedAt`
- https://appwrite.io/docs/products/databases/quick-start — web SDK imports (`Client`, `ID`, `TablesDB`), custom vs `ID.unique()`
- https://appwrite.io/docs/tooling/command-line/tables — `appwrite.config.json` structure, `appwrite push tables`, in-place column updates, `previousKey` rename
- https://appwrite.io/docs/tooling/command-line/commands — `push`/`pull` resource list (no data command), `init`, `--force`/`--all`
- https://appwrite.io/docs/products/databases/permissions — table-level vs row-level permissions, grant model, `Role.users()`
- https://appwrite.io/docs/products/auth/security — session limit (default 10, max 100), password dictionary/history/personal-data
- https://appwrite.io/changelog/entry/2025-09-02 — JS SDKs moved to object arguments (web v19, node v18)
- https://appwrite.io/changelog/entry/2025-04-16 + https://appwrite.io/docs/products/network/endpoints — Frankfurt region `fra.cloud.appwrite.io`, region immutable after creation
- https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/ + community threads — Pages SPA fallback, `_redirects` must be in build output
- Appwrite forum threads on `cookieFallback` / `localStorage` session and the "custom domain" warning — MEDIUM

### Tertiary (LOW — corroboration only)
- Various 2026 blog posts on Cloudflare Pages + Vite; Appwrite CLI migration posts
- Project docs `.planning/research/{STACK,ARCHITECTURE,PITFALLS}.md` — frontend stack + pitfalls HIGH; all Supabase/custom-API content explicitly superseded by D-01/D-02

## Metadata

**Confidence breakdown:**
- Standard stack (versions, package identity): HIGH — every version run against npm this session; identities cross-checked with official repos
- Appwrite API surface (method names, arg shapes, TablesDB rename, object args): MEDIUM — from official docs this session, not executed end-to-end; SDK `.d.ts` inspection during planning will confirm A1–A4, A11
- Session persistence behaviour on iOS: MEDIUM — consistent across official docs + multiple forum threads; needs real-device confirmation (Phase 4)
- Recovery email deliverability: LOW-MEDIUM — mechanism documented; Cloud default-sender reliability is the open risk (A5)
- Frankfurt-on-Free-tier: LOW — conflicting signals (A6); first plan task must verify
- Cloudflare Pages deploy + SPA fallback: MEDIUM — well-documented pattern
- Pitfalls: HIGH — derived from the project's own PITFALLS.md plus this session's SDK findings

**Research date:** 2026-08-27
**Valid until:** ~2026-09-26 for the stack table (Appwrite and Vite/TanStack ship frequently — re-run `npm view` at plan time); Appwrite API-shape findings stable for the 26.x / 1.8 line.
