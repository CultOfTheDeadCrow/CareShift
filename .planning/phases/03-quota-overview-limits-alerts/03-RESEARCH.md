# Phase 3: Quota Overview, Limits & Alerts - Research

**Researched:** 2026-09-08
**Domain:** Pure derived-on-read quota engine (distinct calendar-date counting, year-scoped configurable limits) + React/TanStack Query overview UI + PocketBase config writes
**Confidence:** HIGH (the phase is almost entirely pure client-side logic over an already-built data layer; every cited codebase file was read this session)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**The counting engine**
- **D-01:** `usedDays` counts **distinct `YYYY-MM-DD` calendar dates**, never range lengths or a stored `day_count` sum. An episode is exploded into its inclusive `[start_date, end_date]` dates and each date is bucketed by **its own** four-character year prefix. Two overlapping episodes for the same parent+child count a shared date once. Same distinct-date primitive Phase 2 built for the history day-count (`src/lib/entryDates.ts` neighbourhood) — reuse or extract, don't reimplement. Reversible (pure function).
- **D-02:** Date handling stays **string-only**, following `src/lib/entryDates.ts`: year of a date is `value.slice(0, 4)`, date ordering is a lexical string compare, and **no `Date` object is ever constructed from a stored date string**. Exploding a range into dates uses calendar arithmetic that does not round-trip through a timezone-sensitive `Date` (a small pure day-incrementer, tested under a non-EU `TZ`).
- **D-03:** The engine takes the **already-loaded entries list** (from `useEntries`) plus the year and the `year_configs` numbers as inputs and returns a plain view-model (per child: `{ childId, perParent: { parentId, used, limit, state } }`, plus `capByParent: { parentId, used, cap, state }`). It performs **no fetching**. Quota math exists in exactly this one module; the UI only renders its output.
- **D-04:** `state` is a small enum derived by the engine, not the UI: `ok | near | at_limit | over`. Rule: `used > limit` → `over`; `used === limit` → `at_limit`; `remaining <= threshold` → `near` (using `<=`, never `===`); else `ok`. `remaining` = `max(0, limit - used)` and never renders negative; the "how far over" figure is a separate `over = max(0, used - limit)`.

**Near-limit thresholds (ALERT-01, ALERT-02)**
- **D-05:** Thresholds are **fixed constants, not user-configurable** in v1: **`near` fires at `<= 3` days remaining against a per-child limit** and **`<= 5` days remaining against the per-parent cap**. These two constants live in one named place in `src/lib/` (e.g. `QUOTA_NEAR_CHILD = 3`, `QUOTA_NEAR_PARENT = 5`) — threshold *offsets*, not limit literals, so they do not trip `noLimitLiterals.test.ts`. Reversible.

**Overview screen — grid (QUOTA-01..04)**
- **D-06:** The children × parents grid renders as **one card per active child**, each card listing the two parents as `Name  used / limit` rows, plus a **separate "Overall cap" card** at the end with each parent's total-days-used across all children as `Name  used / cap`. Archived children with episodes in the viewed year still appear (their days count); the UI-phase decides visual marking.
- **D-07:** A cell/row always shows **`used / limit`** as its primary figure — the grid never shows a standalone "remaining" number. `near` → warning marker, `at_limit` → "at limit" marker, `over` → "over" treatment plus a `+N over` label. Exact visuals are the Phase 3 UI-phase's.
- **D-08:** The engine and grid handle **any number of children including zero** — a household with no children yet shows an empty state pointing to the Children screen.

**Year switching (QUOTA-05, QUOTA-06)**
- **D-09:** A compact **year switcher sits at the top of the Overview** (mirrored in Settings › Yearly limits). Defaults to today's calendar year (`todayYmd().slice(0,4)`). Selectable range = the **union** of: every year with ≥1 episode, every year with a `year_configs` row, and the current year — sorted descending. Widget (arrows vs `<select>`) is the UI-phase's call.
- **D-10:** **Everything on the Overview follows the selected year** — grid, near-limit/over flags, and needs-attention list, all computed by the same `usedDays` call with a different `year` argument. Past years are read-only in effect but not specially suppressed. 1 January is a non-event.

**Over-limit save warning (QUOTA-07)**
- **D-11:** Saving an episode from `/log` (create or edit) that would put a parent **over** a per-child limit or the per-parent cap for the affected year shows a **confirm dialog** — same pattern as the Phase 2 overlap dialog (`Dialog` component), primary action "Save anyway", never blocks. New gate **alongside** the existing overlap and cross-year checks; ordering relative to the overlap dialog is the planner's to sequence. Copy states which meter is exceeded and by how much, no legal-advice / shaming framing. Reuses the engine against the soon-to-be-saved entry folded into the loaded list. Reversible.

**Needs-attention list (ALERT-03)**
- **D-12:** A **"Needs attention" section on the Overview**, below the grid, lists the **viewed year's** episodes whose `note_status === 'pending'` **or** `submission_status === 'not_submitted'`. Each row identifies the child + date range and which gap it has; tapping it opens that episode in **`/log` edit mode** (`/log?id=…`). Own empty state. Not a separate screen, not a reuse of the History filter.
- **D-13:** The list is **purely derived** every render — no stored "resolved" flag, no dismissal. `not_needed` note status and `submitted` / `reimbursed` are not flagged.

**Limits & parents configuration (CONF-01..04)**
- **D-14:** Configuration lives in the **existing Settings screen** as a **"Yearly limits"** section: a year picker (same range rule as D-09), two number inputs (per-child limit, per-parent overall cap), a save action, and the verbatim "these are numbers you set, not legal advice" note. No new nav item, no new route.
- **D-15:** Writes go through a **new `src/api/config.ts` surface** extending the existing read-only module: add `upsertYearConfig(year, { perChildLimit, perParentCap })` and `renameParent(parentId, displayName)`. `year_configs` `createRule` / `updateRule` are already authenticated-only; `deleteRule` is withheld. A new `src/hooks/` wrapper mirrors `useParents` / `useEntries` (query + invalidating mutation). Reversible.
- **D-16:** **CONF-03 "a new year inherits the previous year's limits" is lazy.** When `getYearConfig(year)` returns `null`, the overview and the settings form compute/prefill against the **most recent prior year's `year_configs` row** and show a subtle note ("Showing 2026's limits — set 2027's in Settings"). A `year_configs` row is written **only when the user saves** in Settings. No row is created as a side effect of viewing. Reversible.
- **D-17:** **Parent display-name rename** rides along in the same Settings section (two text inputs for the two fixed parent rows — no add/remove). The grid, needs-attention rows, and `/log` parent selector all already resolve parent id → display name via `useParents`, so a rename propagates for free.

### Claude's Discretion

- Whether the distinct-date primitive is **extracted from** the Phase 2 day-count helper into a shared module or the day-count helper is refactored to call the new engine — the observable rule (distinct `YYYY-MM-DD`, inclusive) is fixed.
- Exact view-model field names and module layout under `src/lib/` (a `quota/` folder vs. flat files), following the `entryDates.ts` / `entryDisplay.ts` precedent.
- The named home for the two threshold constants and whether `noLimitLiterals.test.ts` needs a scoped allowance for `3` / `5`.
- Whether the year switcher is prev/next arrows or a native `<select>`; the widget for the Settings year picker.
- Ordering of the over-limit save dialog relative to the existing overlap dialog in the `/log` flow.
- Whether "Needs attention" rows are sorted by date, by gap type, or oldest-first.
- The exact `upsertYearConfig` shape (findFirst-then-update vs. an idempotent create with duplicate-year recovery, mirroring `createChild` / `createEntry`).
- Fixture scope beyond the ROADMAP's non-negotiable set (that set is the floor, not a menu).

### Deferred Ideas (OUT OF SCOPE)

- **User-configurable alert thresholds** — v1 ships fixed `3` / `5`; ALERT-05 is v2.
- **Single-parent limits (30/70) and a `singleParent` flag on `year_configs`** — not this household.
- **Age-12 eligibility** (stop counting from the 12th birthday) — v2, AGE-01..03. The engine counts every in-year date regardless of the child's age for now.
- **"At this rate" projection** from prior-year usage — v2, INS-01.
- **Dismissible alerts** — not needed while the whole overview is re-derived on open.
- **Auto-creating a `year_configs` row on first view of a new year** — rejected for the two-device write race.
- **Export / year summary** — Phase 4, EXP-01/02.
- Service worker, offline viewing, install, update flow — Phase 4.
- Any change to `/log` beyond the new over-limit save gate; any change to `/history` beyond what needs-attention rows need.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| QUOTA-01 | Per-year, per-parent days used / remaining for each child against the per-child limit | `usedDays(entries, parentId, childId, year)` + `quotaState`; view-model in the quota engine (§Code Examples) |
| QUOTA-02 | Per-year per-parent total days used across all children against the per-parent cap | `usedDaysForParent(entries, parentId, year)` — distinct dates across children (see Assumption A1) |
| QUOTA-03 | Home screen = children × parents overview, each cell `used / limit`, plus per-parent overall-cap row | Card-per-child grid (D-06); `buildOverview` pure view-model builder; `Overview.tsx` replaces the placeholder |
| QUOTA-04 | Counts derived from episodes filtered by year — no stored counters, no destructive reset | Engine is pure over `useEntries().data`; no schema change; Pitfall 6 |
| QUOTA-05 | Switch displayed year; past years remain viewable and unchanged | `overviewYearOptions` (union rule, D-09); single `year` arg threads through the engine |
| QUOTA-06 | On 1 January the current-year view starts empty automatically | Non-event — `todayYmd().slice(0,4)` default + year-prefix filter; freeze-clock fixture |
| QUOTA-07 | Saving an over-limit episode shows a warning but still saves | New `Dialog` gate in `Log.tsx` `handleSubmit`, engine run against `[...entryList, candidate]` (D-11) |
| CONF-01 | Set per-child limit and per-parent cap | `upsertYearConfig` in `src/api/config.ts` + Settings form (D-14/D-15) |
| CONF-02 | Limits stored per calendar year; editing one year does not alter another | `year_configs` unique `year` index (already migrated); one row per year; guard test |
| CONF-03 | A new year inherits the previous year's limits as starting values, editable after | `resolveYearConfig(configs, year)` lazy fallback to most-recent prior row (D-16) |
| CONF-04 | Defaults 15 / 35; UI notes numbers are user-set, not legal advice | Seed row `1756400500_seed_year_config_2026.js` (15/35 live only there); verbatim note in Settings |
| ALERT-01 | Overview flags near a per-child limit | `quotaState` with `QUOTA_NEAR_CHILD = 3`, `remaining <= 3` |
| ALERT-02 | Overview flags near the per-parent cap | `quotaState` with `QUOTA_NEAR_PARENT = 5`, `remaining <= 5` |
| ALERT-03 | "Needs attention" list of pending-note / not-submitted episodes | Pure filter over entries for the viewed year (D-12/D-13); rows link to `/log?id=…` |
| ALERT-04 | Alerts are in-app derived state, recomputed on app open — no push, no background jobs | Everything is a render-time derivation; `useEntries` `refetchOnWindowFocus`/`refetchOnMount` is the "recompute on open"; Pitfall 15/16 |
</phase_requirements>

## Summary

Phase 3 is unusual: it is the highest-value phase in the project and it introduces **almost no new infrastructure**. There is no new PocketBase collection, no new npm dependency, no new route. The two collections it needs (`year_configs`, `parents`) exist with the correct rules, their DTOs and mappers exist (`src/api/map.ts`, `src/api/types.ts`), and the read half of the config API exists (`getYearConfig`, `listParents`). What the phase adds is: (1) one pure counting module under `src/lib/`, (2) a pure view-model builder that turns the loaded entries list + resolved limits into the Overview grid + needs-attention list, (3) two thin write functions in `src/api/config.ts` plus a hook, (4) real screens for `Overview.tsx` and `Settings.tsx` (both currently placeholders), and (5) a new save-time gate in `Log.tsx`.

The technical risk is concentrated in one place: **enumerating the distinct `YYYY-MM-DD` dates of an inclusive range without a timezone or DST bug.** The codebase already forbids constructing a `Date` from a stored date string (`src/lib/entryDates.ts` header, Pitfall 2) and ships a `npm run test:tz` convention. `date-fns` is named in CLAUDE.md but is **not actually a dependency** and its `eachDayOfInterval` is unsafe here (it iterates in local time; `new Date('2026-01-01')` is UTC midnight and shifts under a non-EU `TZ` — date-fns issue #2181). The recommendation is a ~15-line pure integer day-incrementer (`Y/M/D` with a days-in-month table and the leap rule), or equivalently `Date.UTC(...)` stepping read back via `getUTC*` — the exact technique `src/lib/entryDisplay.ts:dayCount` already uses and proves under `test:tz`.

**Primary recommendation:** Build `src/lib/quota/` as pure modules mirroring the `entryDates.ts` / `entryOverlap.ts` precedent: `dateRange.ts` (`eachYmdInclusive`), `usedDays.ts` (distinct-date `Set`), `state.ts` (`quotaState` + the two `QUOTA_NEAR_*` constants), `yearConfig.ts` (`resolveYearConfig` lazy fallback), and `overview.ts` (`buildOverview` view-model). Co-locate a `.test.ts` for each and put the entire ROADMAP fixture matrix in them. Add `listYearConfigs` + `upsertYearConfig` + `renameParent` to `src/api/config.ts`, a `useYearConfigs` hook (long `staleTime`, invalidated by the mutation) and a `useParentMutations` (or extend `useParents`). Wire the `Dialog` gate into `Log.tsx`. Add `npm run test:tz` to CI (currently only `npm test` runs).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Distinct-date counting / quota math | Client pure module (`src/lib/quota/`) | — | No custom server exists; PocketBase serves records only; data volume is dozens of rows (ARCHITECTURE.md §"adapt to client-side", 03-CONTEXT canonical_refs) |
| Limit resolution (lazy year inheritance) | Client pure module (`resolveYearConfig`) | PocketBase (`year_configs` rows) | The rows are the source of truth; the *fallback* rule is a read-time derivation (D-16) |
| Overview grid + needs-attention derivation | Client pure module (`buildOverview`) → route component | TanStack Query cache | View-model is a pure function of `(entries, children, parents, year, resolvedLimits)`; the component only renders (D-03) |
| Alert / near-limit state | Client pure module (`quotaState`) | — | In-app derived state recomputed on render (ALERT-04, Pitfall 15/16) |
| "Recompute on app open" | TanStack Query (`refetchOnWindowFocus` + `refetchOnMount` on `useEntries`) | — | Already the whole cross-device sync story (Phase 2); no background job |
| Limit / parent-name persistence | `src/api/config.ts` (the SDK seam) | PocketBase collections `year_configs`, `parents` | `eslint no-restricted-imports` forces every SDK call into `src/api/*` |
| Authorization on the config writes | PocketBase collection rules | — | `year_configs`/`parents` `createRule`/`updateRule` = `@request.auth.id != ""` (already migrated); the shared session is the gate |
| Over-limit save gate | `Log.tsx` (route) using the pure engine | — | A UI confirmation flow; reuses `Dialog` and the engine, no persistence (D-11) |

## Standard Stack

**This phase installs no new packages.** Everything needed is already in `package.json`.

### Core (already present)
| Library | Version (package.json) | Purpose in this phase | Why standard |
|---------|-----------------------|-----------------------|--------------|
| react | ^19.2.8 | `Overview` / `Settings` screens, the save-gate dialog state | Project framework |
| @tanstack/react-query | ^5.102.8 | `useYearConfigs` query + `upsertYearConfig` / `renameParent` mutations; `useEntries` refetch = "recompute on open" | Established pattern (`useEntries`, `useParents`, `useChildren`) |
| react-router-dom | ^7.18.3 | Year switcher via search param (optional), needs-attention row → `/log?id=…` | Already the router; `Log.tsx` reads `useSearchParams` |
| zod | ^4.5.1 | Validate the two limit numbers and the parent display name in `src/schemas/` | Established pattern (`src/schemas/child.ts`, `entry.ts`) |
| pocketbase | ^0.28.0 | `pb.collection('year_configs').getFullList / create / update`, `pb.collection('parents').update` — **only inside `src/api/config.ts`** | SDK seam |

### Supporting (dev, already present)
| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| vitest | ^4.1.11 | Unit tests for the pure modules; `*.flows.test.tsx` for the rendered flows | Default pool in v4 is `forks`, which inherits `process.env.TZ` from the parent — `npm run test:tz` works [CITED: github.com/vitest-dev/vitest discussions/1718] |
| cross-env | ^10.1.0 | `test:tz` sets `TZ=America/Los_Angeles` before Vitest starts | Already wired in `package.json` `scripts.test:tz` |
| @testing-library/react + user-event | ^16.3.3 / ^14.6.7 | Rendered-flow tests (grid, year switch, needs-attention nav, over-limit dialog, Settings save) | Harness `src/test/setup.ts` exists; `*.flows.test.tsx` established in Phase 2 |
| jsdom | ^29.1.1 | Test environment | `vite.config.ts` `test.environment: 'jsdom'` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-rolled `eachYmdInclusive` integer incrementer | `date-fns` `eachDayOfInterval` | **Rejected.** `date-fns` is not a dependency; adding it violates the minimal-deps posture (Pitfall 18, `noThirdPartyAssets` guard ethos). `eachDayOfInterval` iterates in local time and `new Date('YYYY-MM-DD')` is UTC midnight → off-by-one under a non-EU `TZ` (date-fns issue #2181) [CITED: github.com/date-fns/date-fns/issues/2181] |
| Integer `Y/M/D` incrementer | `Date.UTC(y, m-1, d)` stepping + `getUTCDate()` readers | Equivalent and already proven in `src/lib/entryDisplay.ts:dayCount` under `test:tz`. Either is acceptable (Claude's Discretion: extract vs. reimplement). UTC stepping reuses an existing pattern; the pure integer version matches D-02's "no `Date` object" wording most literally. |
| `getFullList()` for `year_configs` | `getFirstListItem` per year (current `getYearConfig`) | Load all rows once (there are 1–3) and resolve the lazy fallback in a pure function — mirrors History loading all entries and filtering client-side (Phase 2 D-18/D-25). Fewer round-trips, and the fallback needs sibling rows anyway. |
| `refetchOnWindowFocus` for `useYearConfigs` | Long `staleTime`, no focus refetch (like `useParents`) | Configs change ~yearly; mirror `useParents` (`staleTime: ONE_HOUR`, `refetchOnWindowFocus: false`). The mutation invalidates the key so the editing device updates instantly; the other device picks it up on next mount / after staleTime. |

**Installation:** none.

## Package Legitimacy Audit

> Not applicable — this phase installs zero external packages. All libraries used are already in `package.json` and were vetted in Phases 1–2.

| Package | Registry | Verdict | Disposition |
|---------|----------|---------|-------------|
| *(none added)* | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                        ┌─────────────────────────────────────────────┐
   PocketBase            │                CLIENT (SPA)                 │
   collections           │                                             │
 ┌──────────┐            │  ┌────────────┐   ┌───────────┐             │
 │ entries  │──listEntries──▶│ useEntries │   │ Settings  │            │
 └──────────┘  (exists)  │  └─────┬──────┘   │  screen   │            │
 ┌──────────┐            │        │          └─────┬─────┘             │
 │ children │──listChildren─▶ useChildren           │ upsertYearConfig │
 └──────────┘            │        │                 │ renameParent     │
 ┌──────────┐            │        │          ┌──────▼──────────┐       │
 │ parents  │──listParents──▶ useParents ───▶│ src/api/config  │──────────▶ PocketBase
 └──────────┘            │        │          │  (SDK seam)     │ create/update
 ┌──────────┐            │        │          └─────────────────┘       │
 │year_configs│─listYearConfigs─▶ useYearConfigs                        │
 └──────────┘            │        │                                    │
                         │        ▼                                    │
                         │  ┌───────────────────────────────────────┐  │
                         │  │      src/lib/quota/  (PURE)            │  │
                         │  │  eachYmdInclusive(start,end)           │  │  ← DST/TZ-immune
                         │  │  usedDays(entries,parent,child,year)   │  │    integer arithmetic
                         │  │  usedDaysForParent(entries,parent,yr)  │  │
                         │  │  resolveYearConfig(configs, year)      │  │  ← lazy inherit (D-16)
                         │  │  quotaState(used,limit,threshold)      │  │  ← ok|near|at_limit|over
                         │  │  buildOverview(entries,children,       │  │
                         │  │     parents, year, resolvedLimits)     │  │
                         │  └──────────────┬────────────────────────┘  │
                         │                 │ view-model                 │
                         │        ┌────────▼─────────┐                  │
                         │        │  Overview screen │  year switcher   │
                         │        │  · card per child (used/limit + state)
                         │        │  · Overall-cap card                 │
                         │        │  · Needs-attention list ──▶ /log?id= │
                         │        └──────────────────┘                  │
                         │                                             │
                         │   Log.tsx handleSubmit:                      │
                         │     cross-year → overlap → [NEW] over-limit  │
                         │     gate (engine over [...entries,candidate])│
                         │     → Dialog "Save anyway" → mutate          │
                         └─────────────────────────────────────────────┘
```

Trace the primary use case: `useEntries` + `useChildren` + `useParents` + `useYearConfigs` load → `resolveYearConfig(configs, selectedYear)` picks the limit numbers → `buildOverview(...)` explodes every episode into distinct in-year dates, dedupes per (parent, child) into a `Set`, compares to the resolved limits, derives `state` → the grid renders `used / limit` + a state treatment per row → the needs-attention list is a parallel pure filter over the same entries.

### Recommended Project Structure

```
src/
├── lib/
│   └── quota/                 # new — pure, co-located tests, runs under test:tz
│       ├── dateRange.ts       # eachYmdInclusive(start, end): string[]
│       ├── dateRange.test.ts
│       ├── usedDays.ts        # usedDays(...), usedDaysForParent(...)
│       ├── usedDays.test.ts
│       ├── state.ts           # QuotaState, QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT, quotaState()
│       ├── state.test.ts
│       ├── yearConfig.ts      # ResolvedLimits, resolveYearConfig(configs, year)
│       ├── yearConfig.test.ts
│       ├── overview.ts        # OverviewModel, buildOverview(...), needsAttention(...)
│       ├── overview.test.ts
│       └── yearOptions.ts     # overviewYearOptions(entries, configs, currentYear)
├── api/
│   └── config.ts             # + listYearConfigs, upsertYearConfig, renameParent
├── hooks/
│   ├── useYearConfigs.ts     # new — query + useYearConfigMutation
│   └── useParents.ts         # + useParentMutations (rename) OR a sibling file
├── schemas/
│   ├── yearConfig.ts         # new — zod: two positive-int limits, sane bounds
│   └── parent.ts             # new — zod: display name, max 100 (mirror migration)
├── routes/
│   ├── Overview.tsx          # placeholder → real quota screen (keep quick-log CTA)
│   ├── Overview.flows.test.tsx  # new
│   ├── Settings.tsx          # placeholder → Yearly limits + parent rename (keep sign-out)
│   ├── Settings.flows.test.tsx  # new
│   └── Log.tsx               # + over-limit save gate
├── components/
│   ├── QuotaCard.tsx (+ .module.css)   # new — one child card, or generic
│   └── (reuse Dialog, ListRow, Button, Input, ErrorCard, SkeletonRow)
└── guards/
    └── noLimitLiterals.test.ts   # unchanged — verify engine keeps it green
```

### Pattern 1: Pure `src/lib/` module + co-located test + `test:tz`
**What:** Every piece of date/quota logic is a pure function with no React import, a co-located `*.test.ts`, and must pass under `TZ=America/Los_Angeles`.
**When to use:** All of the quota engine.
**Example:** `src/lib/entryDates.ts` + `src/lib/entryDates.test.ts` (read this session). The test header states the file "must pass under `npm run test:tz`" and the `freezeYear()` helper uses `vi.setSystemTime(new Date(\`${year}-06-15T12:00:00\`))` (local, no `Z`).

### Pattern 2: Thin TanStack Query hook wrapping the `src/api/` seam
**What:** `useXxx()` = `useQuery` over an `api/` list function; `useXxxMutations()` = `useMutation` whose `onSuccess` invalidates the query key.
**When to use:** `useYearConfigs`, parent rename.
**Example:** `src/hooks/useEntries.ts` and `src/hooks/useChildren.ts` (read this session). Mirror `useParents.ts` for `staleTime`/`refetchOnWindowFocus` on the config query since limits are near-static.

### Pattern 3: Idempotent write with duplicate recovery
**What:** `createChild` / `createEntry` pass a client-generated id and, on a duplicate-key 400, re-read and return the existing row.
**When to use:** `upsertYearConfig` — but keyed on the **unique `year` index**, not the record id. On the `validation_not_unique` error under `data.year` (STATE.md: observed shape is HTTP 400, `data.<field>.code === 'validation_not_unique'`), re-`getFirstListItem(year=...)` and `update` it. This is the two-device first-save race guard (D-16 rationale).
**Example:** `src/api/children.ts:createChild` + `src/api/errors.ts:isDuplicateId` (read this session — note `isDuplicateId` checks `fieldErrors.id` specifically; a new `isDuplicateYear` predicate or a generalized `isDuplicateField(e, 'year')` is needed).

### Pattern 4: Save-flow gate that reuses a pure predicate over the loaded list
**What:** `Log.tsx:handleSubmit` runs `findOverlap(candidate, entryList)` (pure, no fetch) and, on a hit, opens a `Dialog` holding `pendingValues` to replay on "Save anyway".
**When to use:** The over-limit gate is a structural copy — compute the candidate's affected year, fold the candidate into `entryList`, run the engine for that parent (both per-child and cap), and if any resulting `state === 'over'` that was not already `over`, open a second `Dialog`.
**Example:** `src/routes/Log.tsx` lines ~184–215 (`handleSubmit` / `confirmOverlap` / `closeOverlap`), read this session.

### Anti-Patterns to Avoid
- **Re-deriving quota math in a component.** The `used/limit/state` triple is computed once in `buildOverview` and only rendered (D-03, Pitfall 4). The over-limit gate calls the same engine — it does not re-implement "is this over."
- **`entry.startDate.slice(0,4)` as *the* year for a multi-year episode.** Phase 2 rejects cross-year ranges so every stored episode is single-year, but bucket **each enumerated date** by its own prefix anyway (D-01, Pitfall 1) so the primitive stays correct if the cross-year rule ever relaxes.
- **`new Date(entry.startDate)` / `parseISO(entry.startDate)` / `.toISOString().slice(0,10)`.** Pitfall 2; forbidden by `src/lib/entryDates.ts` and `entryDisplay.ts` headers.
- **`used = sum(dayCount(e.start, e.end))`.** Range-length summing double-counts overlapping episodes (Pitfall 12, D-01). Count `Set` size.
- **Threshold as `remaining === 3`.** Must be `<=` (D-04, Pitfall 4) — a multi-day episode can jump `remaining` from 4 to −1.
- **Creating a `year_configs` row when a year is merely *viewed*.** D-16 — write only on save; two-device race.
- **A stored `used_days` counter or a "reset" job.** Pitfall 6 / ALERT-04.
- **Bare `15` / `35` anywhere under `src/`** (non-test). `src/guards/noLimitLiterals.test.ts` fails the build (`FORBIDDEN_LITERALS = [15, 35]`, matched word-boundaried, comments stripped). Limits come from `year_configs` at runtime; `3` and `5` are fine.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Iterate calendar dates in a range | A `while` loop with `new Date(d.setDate(d.getDate()+1))` | Integer `Y/M/D` incrementer with a days-in-month table + leap rule, **or** `Date.UTC` stepping read via `getUTC*` (as `entryDisplay.ts:dayCount` already does) | `Date` mutation + local-time readers = DST off-by-one and TZ day-shift (Pitfall 2/3) |
| "Which years can I switch to" | Re-collect years ad hoc in the component | Extend the `yearOptions` pattern in `src/lib/historyFilter.ts` into `overviewYearOptions(entries, configs, currentYear)` | The union rule (episodes ∪ configs ∪ current, desc) is already half-built and tested in `historyFilter.ts` |
| Confirm-before-proceed dialog | A new modal | `src/components/Dialog.tsx` (used for delete + overlap) | Consistent a11y/focus behaviour; `confirmInFlight`, `confirmVariant` props exist |
| Duplicate-year write race | Optimistic "check then insert" with no recovery | Mirror `createChild`'s duplicate-id catch, keyed on the `year` unique index | PocketBase enforces the constraint; recover by read+update (D-16) |
| Parent-name length validation | An inline `.length > 100` check | A zod schema mirroring the migration `max: 100`, with a test asserting the two numbers match | Established `src/schemas/child.ts` `CHILD_NAME_MAX` pattern prevents client/server drift |
| Status → "needs attention" classification | New string comparisons in the component | Reuse the `note_status` / `submission_status` enum values from `src/api/types.ts` (`'pending'`, `'not_submitted'`); `src/lib/entryStatus.ts` already groups `'pending'`/`'not_submitted'` as the `attention` tone | Single source for the enum; `entryStatus.ts:ATTENTION` set already encodes exactly this predicate |

**Key insight:** the "deceptively complex" part of this domain is calendar arithmetic across a DST boundary and a non-UTC host. The repo already solved it once (`Date.UTC` in `dayCount`, pure string compares in `entryDates`/`entryOverlap`/`historyFilter`) and codified the `test:tz` discipline. Every new function should be a sibling of those, not a fresh approach.

## Runtime State Inventory

> This is an additive feature phase, not a rename/migration of the codebase. The only "rename"-flavoured element is the **parent display-name** feature (a data edit through new UI), and the only stored state it touches is two well-known rows. Recorded here for completeness.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `parents` rows `parent000000001` / `parent000000002` carry placeholder `display_name` `"Parent 1"` / `"Parent 2"` (`pb_migrations/1756400400_seed_parents.js:9-11`, read this session). `year_configs` has exactly one row: `year=2026, per_child_limit=15, per_parent_cap=35` (`pb_migrations/1756400500_seed_year_config_2026.js:14-17`). | Parent rename = `pb.collection('parents').update(id, { display_name })` via new `renameParent`. No data migration — it is a user-initiated edit. `year_configs` rows are added by the user via `upsertYearConfig`; the 2026 seed row is left as-is. |
| Live service config | None. PocketBase collection rules for `parents` and `year_configs` are already `@request.auth.id != ""` for create/update (`pb_migrations/1756400200_create_parents.js:16-19`, `1756400300_create_year_configs.js:28-31`, read this session) — no rule change, no new migration. | None — confirmed `parents.updateRule` permits an authenticated display-name change. |
| OS-registered state | None. | None. |
| Secrets / env vars | None. `VITE_PB_URL` unchanged. | None. |
| Build artifacts | None — no new package, no new migration file expected. | None. |

**The canonical question — "after every file is updated, what runtime systems still have the old string?"** — is near-vacuous here: the only mutable runtime string is the parent `display_name`, and changing it *is* the feature. No caches, schedulers, or external services embed it.

## Common Pitfalls

### Pitfall 1: Year-boundary misattribution
**What goes wrong:** A 30 Dec → 2 Jan illness (stored as two episodes per Phase 2's cross-year rejection) is counted entirely into one year, or a backfilled January entry created in February is bucketed by creation date.
**Why it happens:** `year = entry.startDate.slice(0,4)` applied once to the whole episode instead of per date.
**How to avoid:** `eachYmdInclusive` yields each date; bucket each by `ymd.slice(0,4)`. Fixture (ROADMAP, non-negotiable): a `2026-12-30 → 2026-12-31` episode + a `2027-01-01 → 2027-01-02` episode contribute 2 days to 2026 and 2 days to 2027; asserting the 2026 overview is unchanged when the 2027 episode is added.
**Warning signs:** any `groupBy(startDate.year)`; a `year` argument that filters episodes rather than dates.

### Pitfall 2: `Date` constructed from a stored string (TZ day-shift)
**What goes wrong:** `new Date('2026-01-01')` is UTC midnight = 2025-12-31 16:00 in `America/Los_Angeles`; the day (and its year) silently moves at exactly the reset boundary.
**Why it happens:** It is the obvious way to iterate or compare dates; dev machine TZ == server TZ hides it.
**How to avoid:** Never build a `Date` from `entry.startDate` / `entry.endDate`. Use string prefix compares (`entryDates.ts`), string `<` ordering, and integer or `Date.UTC` arithmetic for stepping. Fixture: the whole `src/lib/quota/` test suite green under `npm run test:tz`.
**Warning signs:** `new Date(someYmdString)`, `parseISO`, `.toISOString().slice(0,10)`, `date-fns` import.

### Pitfall 3: DST off-by-one in the day count
**What goes wrong:** `(endMs - startMs) / 86_400_000` over 29 Mar 2026 (23h day) or 25 Oct 2026 (25h day) yields a fraction; `Math.round` masks it but a naive `Math.floor` loses a day.
**Why it happens:** Local-time millisecond math has DST; only hit twice a year.
**How to avoid:** Enumerate calendar dates (integer increment) — never subtract timestamps in local time. `Date.UTC` has no DST, so `entryDisplay.ts:dayCount`'s `Math.round((endUTC - startUTC)/86_400_000) + 1` is already safe; the enumerator must be equally safe. Fixture: ranges spanning 29 Mar 2026 and 25 Oct 2026 count exactly.

### Pitfall 4: `used` vs `remaining` vs `over` off-by-one
**What goes wrong:** `remaining` renders `-2`; the near alert never fires because it checks `=== 3`; the grid shows `15 / 15` and "1 day left" simultaneously.
**How to avoid:** One engine. `remaining = max(0, limit - used)`, `over = max(0, used - limit)`, `state` order = `over → at_limit → near(<=) → ok` (D-04). Fixture matrix: `used = limit-1` (near), `used = limit` (at_limit, **not** near even though `remaining=0 <= 3`), `used = limit+3` (over, `+3 over` label, `remaining` renders `0`).

### Pitfall 5: Editing a future year's limits rewrites a past year
**What goes wrong:** A single mutable "limits" row means setting the 2027 numbers changes what the 2026 overview shows.
**How to avoid:** `year_configs` is already year-keyed with a unique `year` index. `upsertYearConfig` touches exactly the one row for that year; `resolveYearConfig` reads the row for the viewed year (or the lazy fallback). Fixture (ROADMAP, non-negotiable): insert a 2027 row → the 2026 grid is byte-identical.

### Pitfall 6: Treating "annual reset" as an operation
**What goes wrong:** A counter column or a 1-Jan job.
**How to avoid:** No counters, no job. 1 January = the new year simply has no episodes yet. Fixture: `vi.setSystemTime('2027-01-01T09:00:00')` → default year is 2027, grid all-zero, 2026 still fully viewable via the switcher.

### Pitfall 7: Overlapping episodes double-count
**What goes wrong:** Two overlapping episodes for the same parent+child inflate `used`, firing a false near/over alert.
**How to avoid:** `Set<string>` of `YYYY-MM-DD`, not `sum(rangeLength)` (D-01). Fixture: episodes `2026-03-02→2026-03-05` and `2026-03-04→2026-03-07` for the same parent+child → 6 distinct days, not 8. The same date for *different* children or *different* parents stays independent.

### Pitfall 8: Per-parent cap semantics (the both-kids-sick-same-day case) — see Assumption A1
**What goes wrong:** Two children sick on the same date, one parent home. Does that consume 1 or 2 against the 35-day cap? Summing per-child `used` gives 2; distinct dates across children gives 1.
**How to avoid:** Decide explicitly and test it. This research recommends **distinct dates across all children** for the cap (consistent with D-01's distinct-date primitive and "count every logged day as one" applied to the parent's actual days off), but it is an assumption — flag for user confirmation (Assumption A1). Fixture either way: the ROADMAP "both meters" case (under per-child on every child, over the cap) does not disambiguate it, so add a dedicated overlapping-different-children fixture.

### Pitfall 9: Alerts don't clear after an edit/delete
**What goes wrong:** Near alert sticks after the mis-logged episode that caused it is deleted.
**How to avoid:** Everything is a render-time derivation from `useEntries().data`; the delete mutation already invalidates the entries key (`useEntryMutations`). No dismissal state. Fixture (flows test): render at 13/15 → near flag shown → delete an episode → re-render → flag gone.

### Pitfall 10: `npm test` in CI does not run `test:tz`
**What goes wrong:** `.github/workflows/deploy.yml` runs only `npm test` (verified this session). A TZ regression in the quota engine would pass CI.
**How to avoid:** Add a `npm run test:tz` step (or a `TZ` matrix) to the CI `test` job. The planner should include this as a task. (Vitest v4 default pool `forks` inherits the env var, so `cross-env TZ=… vitest run` is sufficient — no `poolOptions` change needed [CITED: vitest.dev/config/env].)

### Pitfall 11: `getYearConfig` 404 handling vs. `getFirstListItem` on an empty match
**What goes wrong:** `getYearConfig` catches `status === 404` and returns `null` (verified `src/api/config.ts:22-27`). If you switch to `getFullList` + client resolve, an empty list is `[]`, not an error — handle "no rows at all" (`resolveYearConfig` returns `null` → UI shows a "set your limits" state). The 2026 seed guarantees at least one row in practice, but viewing a year *before* 2026 with only the 2026 row means no *prior* row exists (Assumption A2 — recommended fallback: nearest row in either direction, preferring prior).

## Code Examples

> No external source — these are the recommended shapes, grounded in the repo's existing pure-module conventions (`src/lib/entryDates.ts`, `entryDisplay.ts`, `entryOverlap.ts`, `historyFilter.ts`, all read this session).

### Enumerate the distinct dates of an inclusive range (DST/TZ-immune)
```ts
// src/lib/quota/dateRange.ts
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
function daysInMonth(y: number, m: number): number {
  return m === 2 && isLeap(y) ? 29 : DAYS_IN_MONTH[m - 1];
}

/**
 * Every "YYYY-MM-DD" in the inclusive range [start, end], ascending.
 * Pure integer arithmetic — no Date object is constructed, so it is immune
 * to the host timezone and to DST (Pitfall 2/3). Returns [] for a reversed
 * or malformed range (the caller has already validated shape via zod / the
 * Phase 2 date rules). Mirrors the "split the string into ints, never
 * new Date(str)" rule from src/lib/entryDisplay.ts.
 */
export function eachYmdInclusive(start: string, end: string): string[] {
  if (end < start) return [];
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  if ([ys, ms, ds, ye, me, de].some((n) => !Number.isInteger(n))) return [];

  const out: string[] = [];
  let y = ys, m = ms, d = ds;
  // hard ceiling — a pathological multi-decade range cannot hang the UI
  for (let guard = 0; guard < 100_000; guard++) {
    out.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    if (y === ye && m === me && d === de) break;
    d += 1;
    if (d > daysInMonth(y, m)) { d = 1; m += 1; if (m > 12) { m = 1; y += 1; } }
  }
  return out;
}
```

### Distinct-date `usedDays`
```ts
// src/lib/quota/usedDays.ts
import type { Entry } from '../../api/types';
import { eachYmdInclusive } from './dateRange';

/** Distinct in-year calendar dates this parent logged for this child (D-01). */
export function usedDays(
  entries: Entry[], parentId: string, childId: string, year: string,
): number {
  const dates = new Set<string>();
  for (const e of entries) {
    if (e.parentId !== parentId || e.childId !== childId) continue;
    for (const ymd of eachYmdInclusive(e.startDate, e.endDate)) {
      if (ymd.slice(0, 4) === year) dates.add(ymd);
    }
  }
  return dates.size;
}

/** Distinct in-year calendar dates this parent logged for ANY child — the
 *  per-parent overall-cap figure (QUOTA-02). See Assumption A1: this dedupes
 *  the "both children sick, same day" case to one day. */
export function usedDaysForParent(entries: Entry[], parentId: string, year: string): number {
  const dates = new Set<string>();
  for (const e of entries) {
    if (e.parentId !== parentId) continue;
    for (const ymd of eachYmdInclusive(e.startDate, e.endDate)) {
      if (ymd.slice(0, 4) === year) dates.add(ymd);
    }
  }
  return dates.size;
}
```

### State enum + thresholds
```ts
// src/lib/quota/state.ts
export type QuotaState = 'ok' | 'near' | 'at_limit' | 'over';

// Threshold OFFSETS, not limit literals — noLimitLiterals.test.ts bans only
// bare 15 / 35 (verified: FORBIDDEN_LITERALS = [15, 35]). 3 and 5 are fine.
export const QUOTA_NEAR_CHILD = 3;   // near a per-child limit (ALERT-01)
export const QUOTA_NEAR_PARENT = 5;  // near the per-parent cap  (ALERT-02)

export function quotaState(used: number, limit: number, nearThreshold: number): QuotaState {
  if (used > limit) return 'over';
  if (used === limit) return 'at_limit';
  if (limit - used <= nearThreshold) return 'near';   // <= not === (D-04, Pitfall 4)
  return 'ok';
}

export const remainingOf = (used: number, limit: number) => Math.max(0, limit - used);
export const overOf = (used: number, limit: number) => Math.max(0, used - limit);
```

### Lazy year-config resolution (CONF-03 / D-16)
```ts
// src/lib/quota/yearConfig.ts
import type { YearConfig } from '../../api/types';

export interface ResolvedLimits {
  perChildLimit: number;
  perParentCap: number;
  sourceYear: number;    // the year_configs row actually used
  isInherited: boolean;  // sourceYear !== requested year → show the subtle note
}

export function resolveYearConfig(configs: YearConfig[], year: number): ResolvedLimits | null {
  if (configs.length === 0) return null;
  const exact = configs.find((c) => c.year === year);
  if (exact) {
    return { perChildLimit: exact.perChildLimit, perParentCap: exact.perParentCap,
             sourceYear: year, isInherited: false };
  }
  const priors = configs.filter((c) => c.year < year).sort((a, b) => b.year - a.year);
  // prefer the most recent prior year; fall back to the earliest row overall (A2)
  const pick = priors[0] ?? [...configs].sort((a, b) => a.year - b.year)[0];
  return { perChildLimit: pick.perChildLimit, perParentCap: pick.perParentCap,
           sourceYear: pick.year, isInherited: true };
}
```

### Config writes (extend `src/api/config.ts`)
```ts
// add to src/api/config.ts — the ONLY place the SDK is touched for these
import { yearConfigInput } from '../schemas/yearConfig';
import { parentNameInput } from '../schemas/parent';

export async function listYearConfigs(): Promise<YearConfig[]> {
  const rows = await pb.collection('year_configs').getFullList({ sort: 'year' });
  return rows.map(mapYearConfigRecord);
}

export async function upsertYearConfig(
  year: number, input: unknown,
): Promise<YearConfig> {
  const { perChildLimit, perParentCap } = yearConfigInput.parse(input);
  const body = { year, per_child_limit: perChildLimit, per_parent_cap: perParentCap };
  const existing = await getYearConfig(year);         // reuse the existing 404→null read
  if (existing) {
    return mapYearConfigRecord(await pb.collection('year_configs').update(existing.id, body));
  }
  try {
    return mapYearConfigRecord(await pb.collection('year_configs').create(body));
  } catch (err) {
    if (isDuplicateField(err, 'year')) {              // two-device first-save race
      const row = await getYearConfig(year);
      if (row) return mapYearConfigRecord(
        await pb.collection('year_configs').update(row.id, body));
    }
    throw err;
  }
}

export async function renameParent(parentId: string, input: unknown): Promise<Parent> {
  const displayName = parentNameInput.parse(input);
  return mapParentRecord(
    await pb.collection('parents').update(parentId, { display_name: displayName }));
}
```
(`isDuplicateField` is a small generalisation of `src/api/errors.ts:isDuplicateId`, which currently hard-checks `fieldErrors.id`. STATE.md: the observed shape is HTTP 400 with `data.<field>.code === 'validation_not_unique'`.)

### Over-limit save gate (structural copy of the overlap gate in `Log.tsx`)
```ts
// inside Log.tsx handleSubmit, AFTER date rules, alongside findOverlap:
// 1. build the candidate Entry-shaped object from `values`
// 2. const year = values.startDate.slice(0, 4)
// 3. const folded = mode === 'edit'
//      ? entryList.map(e => e.id === editingEntry!.id ? candidate : e)
//      : [...entryList, candidate];
// 4. run usedDays / usedDaysForParent for values.parentId against `folded`
//    with the resolved limits for `year`
// 5. if any state becomes 'over' (and was not already 'over' before folding),
//    open a second Dialog holding pendingValues → "Save anyway" replays runMutation
// Sequencing vs. the overlap dialog is the planner's call (D-11).
```

### Freezing "today" for the 1-Jan fixture (repo's existing pattern)
```ts
// mirrors src/lib/entryDates.test.ts freezeYear()
vi.useFakeTimers();
vi.setSystemTime(new Date('2027-01-01T09:00:00')); // LOCAL — no trailing Z
// ... assert default year = '2027', grid all-zero, 2026 still in the switcher
vi.useRealTimers(); // in afterEach
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| ARCHITECTURE.md: quota + alerts computed **server-side** in a `summary` payload | **Client-side** pure engine over the loaded records | Superseded when the backend became self-hosted PocketBase (STATE.md 2026-08-28; 03-CONTEXT canonical_refs) — PocketBase serves records, there is no custom server | The engine and all alert logic live in `src/lib/quota/`; ignore ARCHITECTURE.md's "one thin JSON API + Hono" and any `summary` endpoint |
| CLAUDE.md TL;DR: Supabase + `date-fns` | PocketBase; date math hand-rolled with `Date.UTC` / string compares; `date-fns` never added | Phases 1–2 | Do not `npm install date-fns`; follow `src/lib/entryDates.ts` / `entryDisplay.ts` |
| Vitest default pool `threads` (v0.x–v1) | Default pool `forks` (v2+, repo is on v4) | Vitest 2.0 | `cross-env TZ=… vitest run` works without `poolOptions`; `env.TZ` in config would *not* reach `threads` [CITED: vitest.dev/config/env] |

**Deprecated / not applicable:**
- ARCHITECTURE.md `year_configs.alert_threshold_days` column and per-year threshold overrides — v1 thresholds are fixed code constants (D-05, ALERT-05 is v2). The `year_configs` collection as migrated has **no** such column (verified `pb_migrations/1756400300`).
- ARCHITECTURE.md `day_count` / `year` generated columns — the engine counts distinct dates regardless of any stored convenience column (02-CONTEXT D-06).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The per-parent **overall cap** counts **distinct calendar dates that parent logged for any child** in the year (so two children sick on the same day = 1 day against the 35 cap), not the sum of the per-child `used` values. | QUOTA-02, `usedDaysForParent`, Pitfall 8 | If it should be a sum, the cap meter under-reports for households where both kids are often sick together, and the cap alert fires late. Cheap to switch (one function). **Needs user confirmation.** |
| A2 | When the viewed year is *before* the earliest `year_configs` row (e.g. viewing 2025 with only a 2026 row), `resolveYearConfig` falls back to the **nearest row, preferring a prior year, else the earliest row overall**. | CONF-03, `resolveYearConfig`, Pitfall 11 | A wrong pick shows slightly wrong limits for pre-2026 years. Low impact (backfill is current-year only per Phase 2 D-10, so pre-2026 episodes are rare) but the "isInherited" note wording should be honest about direction. |
| A3 | `3` and `5` (the near-limit offsets) do **not** need a scoped allowance in `noLimitLiterals.test.ts`. | D-05, `state.ts` | Verified this session — `FORBIDDEN_LITERALS = [15, 35]` only. Effectively zero risk; listed because CONTEXT flagged it as open. |
| A4 | The PocketBase duplicate-`year` error is HTTP 400 with `data.year.code === 'validation_not_unique'` (same family as the observed duplicate-`id` error in STATE.md). | `upsertYearConfig`, Pattern 3 | If the shape differs, the two-device first-save race surfaces as a thrown error instead of a silent recover. The `getYearConfig`-first path means the race window is small; a tracer probe against live PocketBase (as Phase 1/2 did for `A2`/`A3`) removes the doubt. |
| A5 | `pb.collection('parents').update(id, { display_name })` succeeds for an authenticated (non-superuser) session. | D-17, `renameParent` | Verified from migration source (`updateRule: '@request.auth.id != ""'`, `1756400200:18`) but not exercised against a running server this session. If a later migration tightened it (none seen), rename 403s. Low risk. |
| A6 | Vitest v4's default pool is `forks` and it inherits `process.env.TZ`, so `npm run test:tz` covers the new `src/lib/quota/` tests with no config change. | Validation Architecture, Pitfall 10 | If the pool were `threads`, `test:tz` would silently run in the host TZ. Mitigations: `vite.config.ts` sets no `pool` (verified) so the default applies; the existing `entryDates.test.ts` relies on the same mechanism and passes. |

**If any of A1–A2 matter to the user, resolve them in `/gsd-discuss-phase` follow-up before planning locks.**

## Open Questions

1. **Per-parent cap: distinct dates or sum? (A1)**
   - What we know: CONTEXT D-03 says `capByParent: { used }`; ROADMAP says "total days used across all children"; D-01 establishes distinct-date counting as the primitive.
   - What's unclear: whether "total across all children" means set-union or arithmetic sum when dates coincide across children.
   - Recommendation: distinct-date union (consistent with D-01 and "one logged day = one day"); confirm with the user; add an explicit overlapping-different-children fixture whichever way it lands.

2. **Sort order of the "Needs attention" list (Claude's Discretion)**
   - Recommendation: oldest `start_date` first — the longest-outstanding paperwork gap is the most urgent and least likely to be remembered. Secondary sort by `id` for cross-device determinism (matches the repo's "deterministic order, id tiebreaker" convention).

3. **Over-limit gate vs. overlap gate ordering in `Log.tsx` (Claude's Discretion / D-11)**
   - Recommendation: run the **overlap** check first (it may make the user go back and edit instead, which moots the over-limit question), then the over-limit check. Two sequential single-purpose dialogs, not a combined one.

4. **`year_configs` limit input bounds (schema)**
   - What's unclear: min/max for the two number inputs. Recommendation: integer, `>= 0`, `<= 366` (a year has at most 366 days; a per-child limit or cap above that is meaningless). Reject non-integers and negatives in zod, mirror nothing from the migration (the columns are just `number, onlyInt`).

5. **`useYearConfigs` staleness on the *other* device**
   - With `staleTime: ONE_HOUR` + no focus refetch (mirroring `useParents`), a limit change on phone A shows on phone B only after an hour or a remount. Acceptable per the project's "refetch on focus/mount is the sync story" model, but if the user expects limits to sync as fast as episodes, drop to `staleTime: 0` + `refetchOnWindowFocus: true` like `useEntries`. Recommendation: match `useParents` (near-static data); revisit only if it surprises the user.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build + test | ✓ (CI uses 22; repo builds locally) | ≥ 22 | — |
| npm packages (react, tanstack-query, zod, vitest, cross-env, testing-library, jsdom) | everything | ✓ | see `package.json` | — |
| PocketBase instance | `upsertYearConfig` / `renameParent` manual verification; `listYearConfigs` | ✓ (local `127.0.0.1:8090` per STATE.md; CI mocks the seam) | v0.40.1 local | Flows tests mock `src/api/config` — automated coverage does not need a live server |
| `year_configs` / `parents` collections + 2026 seed | the whole phase | ✓ migrated (`pb_migrations/1756400300`, `_400`, `_500`) | — | — |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** none — the phase is code + tests over an existing data layer.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.11 |
| Config file | `vite.config.ts` (`test.environment: 'jsdom'`, `test.setupFiles: ['./src/test/setup.ts']`) |
| Quick run command | `npm test` (`vitest run`) |
| TZ run command | `npm run test:tz` (`cross-env TZ=America/Los_Angeles vitest run`) — **must be green** for `src/lib/quota/` |
| Full suite command | `npm test && npm run test:tz` |
| Component-test harness | `src/test/setup.ts` (jest-dom matchers + `cleanup()`); `*.flows.test.tsx` mock the `src/api/*` seam with `vi.hoisted` + `vi.mock`, render via `QueryClientProvider` + `MemoryRouter` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| QUOTA-01 | per-child `used/limit/state` correct incl. boundary matrix (limit-1 / limit / limit+3) | unit | `vitest run src/lib/quota/usedDays.test.ts src/lib/quota/state.test.ts` | ❌ Wave 0 |
| QUOTA-02 | per-parent cap = distinct dates across children (A1); "under per-child, over cap" fires cap alert | unit | `vitest run src/lib/quota/overview.test.ts` | ❌ Wave 0 |
| QUOTA-03 | grid renders card-per-child + overall-cap card from the view-model | flows | `vitest run src/routes/Overview.flows.test.tsx` | ❌ Wave 0 |
| QUOTA-04 | counts are pure over entries; no counter/schema | unit (implicit) + `noLimitLiterals` | `npm test` | partial (guard exists) |
| QUOTA-05 | year switcher options = episodes ∪ configs ∪ current, desc; switching re-derives | unit + flows | `vitest run src/lib/quota/yearOptions.test.ts src/routes/Overview.flows.test.tsx` | ❌ Wave 0 |
| QUOTA-06 | clock → 2027-01-01 → default year 2027, grid zero, 2026 intact | unit + flows (fake timers) | `vitest run src/routes/Overview.flows.test.tsx` + TZ run | ❌ Wave 0 |
| QUOTA-07 | folding the candidate → `over` → Dialog "Save anyway" → mutate called | flows | `vitest run src/routes/Log.flows.test.tsx` | file exists; add cases |
| CONF-01/02 | `upsertYearConfig` writes exactly one year's row; other years untouched | unit + flows | `vitest run src/routes/Settings.flows.test.tsx` | ❌ Wave 0 |
| CONF-03 | `resolveYearConfig` lazy fallback + `isInherited` note; adding 2027 row leaves 2026 grid identical | unit | `vitest run src/lib/quota/yearConfig.test.ts src/lib/quota/overview.test.ts` | ❌ Wave 0 |
| CONF-04 | no bare 15/35 under `src/`; verbatim not-legal-advice note present | guard + flows | `npm test` | guard exists |
| ALERT-01/02 | `near` at `<=3` (child) / `<=5` (cap), `<=` not `===` | unit | `vitest run src/lib/quota/state.test.ts` | ❌ Wave 0 |
| ALERT-03 | needs-attention = viewed year's `pending`-note OR `not_submitted`; row → `/log?id=` | unit + flows | `vitest run src/lib/quota/overview.test.ts src/routes/Overview.flows.test.tsx` | ❌ Wave 0 |
| ALERT-04 | delete an episode → flag/list re-derive on next render | flows | `vitest run src/routes/Overview.flows.test.tsx` | ❌ Wave 0 |
| — | DST: ranges over 29 Mar 2026 & 25 Oct 2026 count exactly | unit | `npm run test:tz -- src/lib/quota/dateRange.test.ts` | ❌ Wave 0 |
| — | year-boundary: 30 Dec + 1–2 Jan episodes → 2 + 2 days | unit | `vitest run src/lib/quota/usedDays.test.ts` | ❌ Wave 0 |
| — | overlap same parent+child counts a shared date once | unit | `vitest run src/lib/quota/usedDays.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test` (fast; jsdom + pure units, all mocked).
- **Per wave merge:** `npm test && npm run test:tz`.
- **Phase gate:** both green + `npm run lint` + `tsc -b` before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `src/lib/quota/dateRange.test.ts` — DST (29 Mar / 25 Oct 2026), leap day, reversed/malformed → `[]`, boundary-day inclusion; **must pass under `test:tz`**
- [ ] `src/lib/quota/usedDays.test.ts` — distinct-date dedup, overlap-counts-once, year-boundary two-episode split, non-EU TZ
- [ ] `src/lib/quota/state.test.ts` — the `over → at_limit → near(<=) → ok` matrix at `used = limit-1 / limit / limit+3`, both thresholds
- [ ] `src/lib/quota/yearConfig.test.ts` — exact hit, lazy prior-year fallback, `isInherited` flag, empty list → `null`, pre-earliest-row (A2)
- [ ] `src/lib/quota/overview.test.ts` — full view-model: card-per-child, archived child with in-year episodes still present, overall-cap card, needs-attention filter + sort, "adding a 2027 config leaves the 2026 model identical", "under per-child on every child but over cap"
- [ ] `src/lib/quota/yearOptions.test.ts` — union rule, descending, empty → `[currentYear]`
- [ ] `src/routes/Overview.flows.test.tsx` — render grid, switch year re-derives, needs-attention row navigates to `/log?id=`, delete-clears-flag, empty-children state, fake-timers 1-Jan
- [ ] `src/routes/Settings.flows.test.tsx` — edit + save limits (mutation called, invalidation), parent rename propagates to a rendered consumer, not-legal-advice note present
- [ ] `src/routes/Log.flows.test.tsx` — add over-limit save cases (Dialog appears, "Save anyway" mutates, "Go back" does not); sequencing with the overlap dialog
- [ ] `src/schemas/yearConfig.test.ts` / `src/schemas/parent.test.ts` — bounds; parent-name max equals the `parents.display_name` migration `max` (mirror `child.test.ts`)
- [ ] CI: add `npm run test:tz` to `.github/workflows/deploy.yml` `test` job
- [ ] Extend the `vi.mock('../api/config', …)` factory in the existing `*.flows.test.tsx` files to include `listYearConfigs`, `upsertYearConfig`, `renameParent`

## Security Domain

**`security_enforcement: true`, ASVS L1.** This phase adds two write paths to already-authenticated collections and a pure client engine. No new auth, session, or crypto surface.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No change — the shared-session PocketBase auth from Phase 1 gates every write; `year_configs`/`parents` `createRule`/`updateRule` = `@request.auth.id != ""` |
| V3 Session Management | no | Unchanged |
| V4 Access Control | yes (verify) | PocketBase collection rules enforce authenticated-only; `year_configs.deleteRule` stays `null` (no delete from the app — D-15). `entriesApiSurface.test.ts`-style guard: assert `src/api/config.ts` never calls `.delete(` and never references a collection other than `year_configs` / `parents` by inline name |
| V5 Input Validation | yes | zod on the two limit numbers (integer, `0 <= n <= 366`) and the parent display name (`trim`, `min 1`, `max 100` — mirror `parents` migration). Mirrors `src/schemas/child.ts` / `entry.ts` |
| V6 Cryptography | no | None |
| V7 Error Handling / Logging | yes (minor) | No child names / dates in the new code paths' error copy; the over-limit Dialog copy names the *meter* and the *amount over*, not health detail — and carries no shaming/legal framing (D-11, LOG-03/09 prohibitions carry forward) |

### Known Threat Patterns for {React SPA + PocketBase, client-side derivation}
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Parent display name rendered in the grid / dialogs (stored XSS) | Tampering / Elevation | React escapes text children by default; no `dangerouslySetInnerHTML`; zod strips to a plain trimmed string ≤ 100 chars |
| Absurd limit value (e.g. `per_child_limit = 1e9`) breaks the grid or the `over` math | Denial of Service (cosmetic) | zod upper bound (`<= 366`); `eachYmdInclusive` has a 100k-iteration ceiling regardless |
| SDK call added outside `src/api/` for the new writes | Tampering (bypasses the seam) | `eslint no-restricted-imports` on `pocketbase` (already configured); a `config.ts` surface guard test |
| `upsertYearConfig` two-device race writes a second row for the same year | Tampering (data integrity) | `year_configs` unique `year` index (migrated) + duplicate-field recovery (Pattern 3) |
| Client trusts its own derived counts for an authorization decision | — (not applicable) | The counts are advisory only; the over-limit gate never blocks a save (D-11). No server-side quota enforcement exists or is wanted. |

No `security_enforcement: false` — this section is included. No high-severity items; the phase is low security risk (additive writes to authenticated collections, pure client logic).

## Sources

### Primary (HIGH confidence) — codebase, read this session
- `src/lib/entryDates.ts` (+ `.test.ts`) — string-only date rules, `freezeYear()` fake-timer pattern, `test:tz` requirement
- `src/lib/entryDisplay.ts` — `dayCount` via `Date.UTC` (the DST-safe primitive), "never `new Date(str)`" rule
- `src/lib/entryOverlap.ts` — the pure-predicate-over-loaded-list pattern the over-limit gate copies
- `src/lib/historyFilter.ts` — `yearOptions` union/descending pattern to extend; `startYear` prefix read
- `src/lib/entryStatus.ts` — `ATTENTION` set (`'pending'`, `'not_submitted'`) = the needs-attention predicate
- `src/api/config.ts`, `src/api/types.ts`, `src/api/map.ts`, `src/api/errors.ts` — existing read surface, DTOs, mappers, error predicates
- `src/api/children.ts`, `src/api/entries.ts` — idempotent-create + duplicate-recovery pattern
- `src/hooks/useEntries.ts`, `useParents.ts`, `useChildren.ts` — the query/mutation hook pattern and staleness choices
- `src/routes/Overview.tsx`, `Settings.tsx`, `Log.tsx` — the placeholders to replace and the save-flow to extend
- `src/routes/History.flows.test.tsx`, `Log.flows.test.tsx` — the `*.flows.test.tsx` mocking/render harness
- `src/guards/noLimitLiterals.test.ts` (`FORBIDDEN_LITERALS = [15, 35]`), `migrationRules.test.ts`, `entriesApiSurface.test.ts` — the guard-test conventions
- `pb_migrations/1756400200_create_parents.js`, `1756400300_create_year_configs.js`, `1756400400_seed_parents.js`, `1756400500_seed_year_config_2026.js`, `1756400900_create_entries.js` — collection shapes, rules, seed values
- `package.json`, `vite.config.ts`, `.github/workflows/deploy.yml`, `.planning/config.json` — toolchain, CI (`npm test` only), `tdd_mode`/`nyquist_validation` on
- `.planning/phases/03-quota-overview-limits-alerts/03-CONTEXT.md` — the 17 locked decisions
- `.planning/research/PITFALLS.md` — Pitfalls 1–6, 12, 15, 16 (this phase's design targets)
- `.planning/research/ARCHITECTURE.md` — server-side recommendation, **superseded** to client-side per CONTEXT

### Secondary (MEDIUM confidence) — web, this session
- [date-fns issue #2181 — `eachDayOfInterval` uses local offset even if input is UTC](https://github.com/date-fns/date-fns/issues/2181)
- [date-fns issue #2642 — parsing a date string as a specific time zone](https://github.com/date-fns/date-fns/issues/2642)
- [Vitest `env` config — `TZ` does not propagate into `threads`/`vmThreads` pools](https://vitest.dev/config/env)
- [vitest-dev/vitest discussion #1718 — setting `TZ` env for tests](https://github.com/vitest-dev/vitest/discussions/1718)

### Tertiary (LOW confidence)
- General knowledge: Vitest v4 default pool is `forks` (cross-checked against the repo's working `test:tz` script — A6).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; every library already in use and vetted in Phases 1–2.
- Architecture / patterns: HIGH — direct extension of read-this-session precedents (`entryDates`, `entryOverlap`, `historyFilter`, the hook and guard conventions).
- Date/DST/TZ technique: HIGH — the repo already solved it (`Date.UTC` in `dayCount`) and codified `test:tz`; the web search confirmed the `date-fns` failure mode to avoid.
- Per-parent cap semantics (A1): MEDIUM — genuine domain ambiguity, flagged for user confirmation.
- `upsertYearConfig` duplicate-year error shape (A4) / parent `updateRule` at runtime (A5): MEDIUM — inferred from migration source + STATE.md observations, not exercised live this session.
- Pitfalls: HIGH — sourced from the project's own PITFALLS.md and the ROADMAP's non-negotiable fixture list.

**Research date:** 2026-09-08
**Valid until:** 2026-12-08 (stable — pure logic over a frozen data layer; the only external facts are date-fns/Vitest behaviour, which change slowly). Re-check if `year_configs`/`parents` migrations change or if `date-fns` is added to `package.json`.
