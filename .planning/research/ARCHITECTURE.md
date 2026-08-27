# Architecture Research

**Domain:** Small offline-capable household PWA (shared-login CRUD + derived quota tracking)
**Researched:** 2026-08-27
**Confidence:** HIGH (standard, well-trodden patterns; the domain is simple CRUD with one aggregation)

## TL;DR Recommendations

1. **Client:** SPA with a strict layering — presentational components → route pages → data hooks (TanStack Query) → a **framework-agnostic `api/` module** that is the only place `fetch` is called. That `api/` seam is what keeps a future Capacitor wrapper cheap.
2. **Server:** One thin JSON API service + SQLite. Resources: `children`, `entries`, `settings`/`year_configs`, plus a computed `summary` endpoint. One shared login → session cookie (keep a bearer-token path for Capacitor).
3. **Counts:** **Computed on read**, always. Data volume is dozens of rows. Never store derived quota totals.
4. **Offline:** **Cache-for-viewing only.** Service worker app-shell precache + persisted TanStack Query cache in IndexedDB. **No offline writes, no sync engine, no mutation queue.** Writes require connectivity; the UI disables submit when offline.
5. **Conflicts:** Last-write-wins at row level + `updated_at`. Optional "changed by the other parent" warning via version check. Nothing more.
6. **Alerts/thresholds:** Computed **server-side** and returned inside the `summary` payload. Client only renders and dismisses them.

## Standard Architecture

### System Overview

```
┌───────────────────────────────────────────────────────────────┐
│                    CLIENT (installable PWA)                    │
│  ┌───────────┐   ┌───────────┐   ┌───────────┐   ┌──────────┐  │
│  │ Overview  │   │ EntryForm │   │  Entries  │   │ Children │  │  route pages
│  │  screen   │   │  screen   │   │   list    │   │ Settings │  │
│  └─────┬─────┘   └─────┬─────┘   └─────┬─────┘   └────┬─────┘  │
│        └───────────────┴──────┬────────┴──────────────┘        │
│                    ┌──────────┴──────────┐                     │
│                    │  data hooks (TanStack Query)         │    │  useSummary / useEntries / useChildren
│                    │  - cache, refetch, optimistic writes │    │
│                    └──────────┬──────────┘                     │
│                    ┌──────────┴──────────┐                     │
│                    │   api/  module      │  ◄── portability    │  plain fns: getSummary(year), createEntry(dto)...
│                    │  (the only fetch())  │      seam           │
│                    └──────────┬──────────┘                     │
│   ┌───────────────────────────┼───────────────────────────┐   │
│   │ Service Worker (Workbox): app-shell precache;         │   │
│   │ GET /api/* → NetworkFirst w/ cache fallback           │   │
│   │ IndexedDB: persisted Query cache (last-seen data)     │   │
│   └───────────────────────────┼───────────────────────────┘   │
└───────────────────────────────┼───────────────────────────────┘
                                │  HTTPS JSON  (session cookie / bearer)
┌───────────────────────────────┼───────────────────────────────┐
│                       SERVER (one service)                     │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│   │ /children│  │ /entries │  │ /settings│  │  /summary    │   │  route handlers
│   └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘   │
│        └─────────────┴───┬────────┴────────────────┘           │
│              ┌───────────┴───────────┐   ┌──────────────────┐  │
│              │ validation (zod)      │   │ quota + alert    │  │
│              │ auth (shared login)   │   │ aggregation      │  │
│              └───────────┬───────────┘   └────────┬─────────┘  │
│                          └──────────┬─────────────┘            │
│                              ┌──────┴──────┐                   │
│                              │   SQLite    │                   │
│                              └─────────────┘                   │
└───────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Route pages | Layout, wiring hooks to presentational components | React (or Vue/Svelte) + a config/file router; ~5 routes |
| Presentational components | Render props, emit callbacks; no data access | Framework components, no `fetch`, no query hooks ideally |
| Data hooks | Server-state cache, refetch policy, optimistic updates, offline state exposure | `@tanstack/query` `useQuery`/`useMutation` wrappers |
| `api/` module | Build requests, attach auth, normalize errors, own DTO types. **Only place network I/O happens.** | Plain async functions over `fetch`; no framework imports |
| Service worker | App-shell precache, HTML network-first, API GET cache fallback | `vite-plugin-pwa` (Workbox) `generateSW` |
| Query persister | Hydrate last-seen data on cold start (incl. offline) | `@tanstack/query-persist-client` + `idb-keyval` |
| API route handlers | HTTP surface, status codes, pagination (trivial here) | Hono / Fastify / Express |
| Validation | Reject malformed entries (date order, cross-year, enums) | zod schemas shared client↔server |
| Quota + alert aggregation | The one piece of real logic: group entries by (year, parent, child), compare to limits, emit alerts + paperwork reminders | Single SQL `GROUP BY` + a pure function |
| SQLite | Persistence | One file, WAL mode; `better-sqlite3` or Drizzle/Kysely |

## Recommended Project Structure

Single repository, client + server + a shared types/validation package.

```
shared/
  schema.ts            # zod schemas + inferred TS types for Child, Entry, Settings, Summary
src/                    # client
  api/                 # FRAMEWORK-AGNOSTIC — the portability seam
    client.ts          # fetch wrapper: base URL, auth, JSON, error normalization, online check
    children.ts        # listChildren, createChild, updateChild, archiveChild
    entries.ts         # listEntries(year), createEntry, updateEntry, deleteEntry
    summary.ts         # getSummary(year)  -> counts + alerts + reminders
    settings.ts        # getSettings, updateSettings, getYearConfig(year)
  hooks/               # thin TanStack Query wrappers (framework-bound, disposable)
    useChildren.ts
    useEntries.ts
    useSummary.ts
    useSettings.ts
  routes/
    Overview.tsx       # the core-value screen: per child × per parent matrix
    Entries.tsx        # list + filter by year/child/parent/paperwork status
    EntryForm.tsx      # create/edit one sick day (also used for backfill)
    Children.tsx       # add/edit/archive; shows "ages out on <date>"
    Settings.tsx       # per-child limit, per-parent cap, alert threshold, per-year overrides
  components/          # presentational only
  lib/
    queryClient.ts     # QueryClient + IndexedDB persistence + onlineManager wiring
    dates.ts           # yearOf(date), assertSameYear(start,end), inclusiveDayCount()
    format.ts
  main.tsx
server/
  src/
    db/
      migrations/      # 0001_init.sql ...
      index.ts         # connection, WAL
    routes/
      children.ts
      entries.ts
      settings.ts
      summary.ts       # aggregation + alerts + reminders live here
    auth.ts            # verify shared credential, issue/verify session
    server.ts
  test/
```

### Structure Rationale

- **`api/` is isolated and framework-free** so a Capacitor build (or a swap from React to anything) only changes `client.ts` (base URL, and cookie→bearer token because native WebViews handle cross-origin cookies poorly). Components and even hooks are replaceable; the contract with the server is not.
- **`hooks/` are deliberately thin** — they add caching/refetch policy on top of `api/`. If TanStack Query is ever dropped, the `api/` functions still work unchanged.
- **`shared/` zod schemas** give one definition of every payload, validated on the server and reused for client form validation and types. Prevents client/server drift on the two status enums and the year rule.
- **`summary.ts` on the server** concentrates the only non-trivial logic in one file, testable as a pure function over rows.

## Data Model

```
parents                       -- exactly two rows, seeded; effectively config
  id            (1 | 2)       -- or 'a' | 'b'
  display_name  text

children
  id            uuid pk
  name          text not null
  birth_date    date not null           -- drives "ages out at 12"
  archived_at   timestamp null          -- explicit hide (aged out / no longer tracked)
  created_at    timestamp

entries                                  -- one sick-day record (may span consecutive days)
  id                 uuid pk
  child_id           fk children
  parent_id          fk parents
  start_date         date not null
  end_date           date not null       -- CHECK end_date >= start_date
                                         -- CHECK year(start_date) = year(end_date)  (no cross-year ranges)
  year               int                 -- generated/stored = year(start_date), indexed for grouping
  day_count          int                 -- generated = end_date - start_date + 1  (every day counts as 1)
  note_status        text not null       -- enum: 'none' | 'requested' | 'received'
  submission_status  text not null       -- enum: 'not_submitted' | 'submitted' | 'confirmed'
  comment            text
  created_at         timestamp
  updated_at         timestamp           -- for last-write-wins / stale-edit warning

year_configs                             -- limits change by law; scope them by year
  year              int pk
  per_child_limit   int not null default 15
  per_parent_cap    int not null default 35
  -- optional: single_parent_mode boolean -> 30 / 70

settings                                  -- singleton, non-year-scoped app prefs
  id                (always 1)
  alert_threshold_days   int default 3    -- "approaching" = remaining <= this
  default_year_config    -> fallback values when a year_configs row is absent
```

Notes:
- **Two status flags as 2–3-state enums, not booleans.** `note_status` distinguishes "asked the doctor" from "have the Schein"; `submission_status` distinguishes "sent to Krankenkasse" from "claim confirmed". MVP can collapse to two states each, but the column type should be text-enum from day one to avoid a migration.
- **`day_count` and `year` as generated columns** (SQLite supports `GENERATED ALWAYS AS`) keep the "one logged day = one day" rule and year scoping in the schema, not scattered in code.
- **`parents` as a tiny table** (vs. a free-text field) so entries reference a stable id and the overview always has exactly two columns.
- **`year_configs` keyed by year** directly answers PROJECT.md's "the 2024 change from 10 to 15, COVID-era temporary numbers" — historical years keep their historical limits.

### Year Scoping & "Annual Reset"

- Every entry is bound to a year via `start_date`. **Cross-year date ranges are disallowed** (a New-Year's-Eve illness is entered as two entries). This keeps every count query a plain `WHERE year = ?`.
- **"Annual reset" is not an operation and mutates nothing.** On Jan 1 the app simply defaults its year selector to the new year; last year's data stays queryable via the year switcher. No cron job, no archival step, no risk of data loss.
- Backfill is likewise not a special feature — it is `EntryForm` with a past `start_date`. The only backfill-specific UX is not defaulting the date to today and allowing a prior-year selection.

### Derived Counts: Computed on Read

**Always compute; never store totals.**

- Total data over the app's life: 2 parents × ~3 children × ~15 days/yr × a handful of years ≈ a few hundred rows. A `GROUP BY` is sub-millisecond.
- Stored counters require transactional updates on every create/edit/delete and drift the moment one is missed. There is zero performance justification here.
- The server exposes **`GET /api/summary?year=YYYY`** returning the whole matrix the Overview needs:

```jsonc
{
  "year": 2026,
  "config": { "perChildLimit": 15, "perParentCap": 35 },
  "perParent": [
    { "parentId": 1, "used": 12, "cap": 35, "remaining": 23 },
    { "parentId": 2, "used": 4,  "cap": 35, "remaining": 31 }
  ],
  "perChildPerParent": [
    { "childId": "…", "parentId": 1, "used": 9, "limit": 15, "remaining": 6 }
  ],
  "alerts": [
    { "type": "approaching_child_limit", "childId": "…", "parentId": 1, "remaining": 2 }
  ],
  "reminders": [
    { "type": "missing_note", "entryId": "…" },
    { "type": "not_submitted", "entryId": "…" }
  ]
}
```

The client renders this object more or less directly. One request paints the core screen.

## Offline Strategy — Explicit Recommendation: MINIMAL (cache-for-viewing)

**Recommendation: read-only offline. Do NOT build offline writes or a sync engine.**

Justification:
- Two users, very low write frequency (a handful of sick days per child per year, plus occasional paperwork-status flips). Both parents carry phones with near-constant connectivity.
- Offline writes drag in a mutation queue, tombstones for deletes, replay ordering, merge/conflict UI, and clock-skew handling — easily 5–10× the total app complexity — to save someone from waiting until they have signal to log a day that already happened.
- The stated requirement is literally "usable offline **for viewing**."

What to build:
1. **`vite-plugin-pwa` (Workbox `generateSW`)** — precache the app shell (JS/CSS/icons/manifest). Serve **`index.html` network-first** (never cache-first — that strands users on a stale build).
2. **API `GET` requests: `NetworkFirst` with a cache fallback** so the last-seen Overview/Entries render when offline.
3. **Persist the TanStack Query cache to IndexedDB** (`@tanstack/query-persist-client` + `idb-keyval`, `maxAge` ~7 days). On a cold offline launch the last synced data hydrates before queries run. ~15 lines of config.
4. **Mutations offline:** TanStack Query's `onlineManager` pauses mutations automatically. Keep it simple — detect offline, **disable the submit button and show "You're offline — changes can't be saved yet."** Do not queue.
5. Show a small global "offline / last updated <time>" indicator so a stale Overview is never mistaken for live data — important when the number being read is a legal entitlement.

Upgrade path (document, don't build): if offline logging is ever wanted, TanStack Query already supports paused mutations that auto-retry on reconnect. With server-side last-write-wins and a single household, that is a modest, isolated addition — not a rearchitecture.

## Conflict Handling

- **Online-only writes ⇒ row-level last-write-wins is sufficient.** Add `updated_at`; the last successful `PUT` wins.
- **Optional stale-edit guard:** client sends the `updated_at` it loaded; server returns `409` if the row moved on. Client shows "The other parent changed this entry — reload?" This is a nice-to-have, not MVP.
- Concurrent creation of *different* entries: no conflict by construction.
- The only genuinely shared race — both parents near a limit at once — is handled by the server recomputing `summary` authoritatively on every read: after any refresh both see the true remaining count. No locking needed.

## Alert / Threshold Logic — Server Side

| Concern | Where | Why |
|---------|-------|-----|
| Count aggregation, limit/cap comparison, "approaching" test | **Server** (`summary` handler) | Single source of truth; thresholds & limits are server config; identical logic reusable by any future reminder job |
| Paperwork reminders (`note_status='none'`, `submission_status='not_submitted'`) | **Server** (filter in `summary` or a `/reminders` list) | Same reason; keeps client dumb |
| Rendering banners, colours, severity, ordering | **Client** | Pure presentation |
| Dismiss / snooze an alert | **Client** (local UI state; or a lightweight server flag if it must persist across devices) | Not domain logic |
| Push notifications | **Out of scope** for MVP (needs Web Push + VAPID infra). In-app banners only. | Cost vs. value for 2 users |

The client must **not** re-derive quota math from raw entries — that creates a second source of truth that will disagree with the server after any edge case (archived child, prior-year config, cross-year entry).

## Data Flow

### Read (Overview screen)

```
open app / pull-to-refresh
    ↓
useSummary(year)  ──(cache hit? show stale immediately)──►  render
    ↓ (background)
api/summary.getSummary(year)  →  fetch GET /api/summary?year=2026
    ↓
server: auth → load entries WHERE year → GROUP BY (parent, child)
        → compare vs year_config → build alerts + reminders
    ↓
JSON matrix  →  Query cache (mem + IndexedDB)  →  re-render with fresh data
```

### Write (log / edit a sick day)

```
EntryForm submit
    ↓
online?  ──no──►  disable submit, toast "offline"
    │yes
    ▼
useMutation → api/entries.createEntry(dto)
    ↓  (optimistic: insert into Entries cache, bump Summary optimistically – optional)
POST /api/entries
    ↓
server: zod validate (date order, same-year, enums) → INSERT → return row
    ↓
onSuccess: invalidate ['entries', year] and ['summary', year] → refetch
```

## Scaling Considerations

Effectively **not applicable** — the user count is fixed at two and never grows.

| Scale | Adjustment |
|-------|------------|
| This household (2 users, forever) | SQLite on one small VM/container. No caching layer, no read replicas, no queue. This is the terminal architecture. |
| Hypothetical multi-household product | Add `household_id` to every table + real per-user auth + row scoping. The schema tolerates it; do not pre-build it. |

First thing that would "break" at implausible scale is SQLite write concurrency — irrelevant below thousands of writes/sec.

## Anti-Patterns

### Storing derived quota totals in a column
**What people do:** a `parent_days_used` counter updated on every entry write.
**Why it's wrong:** drifts the first time an update path is missed (bulk edit, delete, admin fix); needs transactions.
**Instead:** `GROUP BY` on read. The dataset is tiny.

### `fetch()` calls scattered through components
**What people do:** call the API directly from a screen or a `useEffect`.
**Why it's wrong:** kills the Capacitor portability seam, spreads auth/error handling, defeats testing.
**Instead:** every network call goes through `src/api/*`; components use hooks.

### Building an offline sync engine / CRDT / mutation queue
**What people do:** "make it offline-first properly" with a local DB and replication.
**Why it's wrong:** 5–10× the complexity of the whole app for two low-frequency users who are almost always online.
**Instead:** cache-for-viewing (SW + persisted query cache); block writes when offline.

### Cross-year date ranges on one entry
**What people do:** allow `start_date` Dec 30 → `end_date` Jan 3.
**Why it's wrong:** every count query must now split days across two years; year scoping stops being a simple `WHERE`.
**Instead:** `CHECK` constraint; user enters two entries.

### Hard-coding 15 / 35
**What people do:** constants in code.
**Why it's wrong:** German law has changed these repeatedly; historical years need historical values.
**Instead:** `year_configs` table keyed by year, with sane defaults.

### Cache-first on `index.html`
**What people do:** precache HTML with cache-first for "speed".
**Why it's wrong:** users are permanently stuck on an old build with no way to update.
**Instead:** network-first for navigation/HTML; precache only fingerprinted assets.

### Re-deriving alerts on the client
**What people do:** compute "approaching limit" in the UI from raw entries.
**Why it's wrong:** a second source of truth that disagrees with the server on edge cases.
**Instead:** server emits `alerts[]` in the `summary` payload; client only styles them.

### Adding per-user auth "just in case"
**What people do:** build accounts/roles anticipating co-parents in two households.
**Why it's wrong:** explicitly out of scope; multiplies auth, sharing, and data-scoping work.
**Instead:** one shared credential → session. Revisit only if the product pivots.

## Suggested Build Order

| # | Deliverable | Depends on | Notes |
|---|-------------|-----------|-------|
| 1 | **Data + API foundation** — repo layout, `shared/` schemas, SQLite + migrations for `children`/`entries`/`year_configs`/`settings`/`parents`, API skeleton, shared-login auth, deploy target | — | Blocks everything. Get the shared credential → session working end to end. |
| 2 | **Children CRUD** — add/edit/archive, birth_date, "ages out on <date>" display | 1 | Simplest resource; proves the full stack (api/ → hook → screen → DB). |
| 3 | **Sick-day entry CRUD + validation** — child, parent, date range, both status enums, year derivation, same-year `CHECK`, list/filter screen. Backfill = same form with past dates. | 1, 2 | Core write path. Annual reset falls out for free (year is just a column/param). |
| 4 | **Summary endpoint + Overview screen** — `GET /api/summary?year`, aggregation, per-child×per-parent matrix, used/remaining vs. limit and cap | 3 | The core value. Pure-function aggregation, well unit-tested. |
| 5 | **Alerts + reminders + Settings** — threshold logic in the summary payload, banners in UI, Settings screen for per-child limit / per-parent cap / threshold / per-year overrides | 4 | Thresholds are trivial once 4 exists. |
| 6 | **PWA packaging + offline-for-viewing** — manifest, `vite-plugin-pwa` service worker, HTML network-first, API GET cache fallback, persisted query cache, install prompt, offline indicator | 2–5 (needs a stable app shell) | Do last so the shell being precached is the finished one. Independent of server work. |
| 7 | **Polish** — year switcher UI, child-aged-out handling in Overview, stale-edit `409` warning, empty/first-run states | 4–6 | Optional hardening. |

Critical path: **1 → 3 → 4 → 5**. Items 2 and 6 can be scheduled flexibly around it; 6 is best last.

## Integration Points

### External Services

| Service | Integration | Notes |
|---------|-------------|-------|
| None (MVP) | — | No Krankenkasse/HR integration (out of scope); status flags are manual. |
| Web Push (future) | VAPID keys + `pushManager` + a server scheduler | Only if reminders must fire when the app is closed. Not MVP. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| components ↔ hooks | props / hook return values | Components never import `api/` or the query client directly. |
| hooks ↔ `api/` | plain async function calls | The seam that survives a framework or Capacitor change. |
| `api/` ↔ server | HTTPS JSON, session cookie (or bearer for native) | Contract defined by `shared/` zod schemas. |
| route handlers ↔ `summary` logic | direct function call over loaded rows | Aggregation is a pure function; easy to test in isolation. |
| server ↔ SQLite | query builder (Kysely/Drizzle) or `better-sqlite3` | Single file, WAL mode. |

## Sources

- [TanStack Query — framework-agnostic core + adapters; offline/`onlineManager`, paused mutations](https://tanstack.com/query/latest) — MEDIUM (official docs, corroborated by community discussion [#776](https://github.com/TanStack/query/discussions/776), [#9585](https://github.com/TanStack/query/discussions/9585))
- [vite-plugin-pwa (Workbox `generateSW`, caching strategies)](https://vite-pwa-org.netlify.app/) / [npm](https://www.npmjs.com/package/vite-plugin-pwa) — MEDIUM
- [Service Workers & PWAs in 2026 — HTML network-first, asset cache-first, SWR for dynamic content](https://javascript.ac/en/blog/service-workers-pwa-guide) — LOW/MEDIUM (secondary, but consistent with Workbox guidance)
- [Building an Offline-First React PWA (2026)](https://dalenguyen.me/blog/2026-01-18-building-offline-first-react-app-complete-pwa-guide) — LOW (single-author blog; used only for corroboration)
- [@tanstack/query-persist-client + idb-keyval persistence pattern](https://tanstack.com/query/latest/docs/framework/react/plugins/persistQueryClient) — MEDIUM (official)
- Domain facts (§45 SGB V day counts / caps, 2024 change, under-12 eligibility) — from `.planning/PROJECT.md` Context section — HIGH (user-provided project context)

---
*Architecture research for: small offline-capable household quota-tracking PWA*
*Researched: 2026-08-27*
