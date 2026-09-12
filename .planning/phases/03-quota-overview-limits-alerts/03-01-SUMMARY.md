---
phase: 03-quota-overview-limits-alerts
plan: 01
subsystem: quota-engine
tags: [react, tanstack-query, pocketbase, vitest, quota, timezone]

# Dependency graph
requires:
  - phase: 02-sick-day-logging-paperwork
    provides: "entries collection (start_date/end_date, child/parent relations), useEntries/useChildren/useParents hooks, the string-only date-handling convention (src/lib/entryDates.ts, entryDisplay.ts)"
  - phase: 01-shared-household-account
    provides: "year_configs and parents collections + seed rows, the src/api/config.ts read half (listParents, getYearConfig)"
provides:
  - "src/lib/quota/ — the distinct-date counting engine (eachYmdInclusive, usedDays, usedDaysForParent, resolveYearConfig, buildOverview), pure and DST/TZ-immune"
  - "listYearConfigs() on src/api/config.ts and the useYearConfigs hook"
  - "QuotaCard presentational component"
  - "The real Overview screen: quota grid + loading/error/zero-children states"
  - "configApiSurface guard fencing src/api/config.ts to year_configs/parents with no delete"
  - "npm run test:tz running in CI on every push/PR"
affects: [03-02-quota-states-alerts, 03-03-year-switching-needs-attention, 03-04-over-limit-gate, 03-05-settings-limits-parents]

# Actuals (#2632)
actuals:
  tokens: 11209
  tasks: 2
  commits: 4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "src/lib/quota/ — pure modules, no React import, co-located *.test.ts, must pass under npm run test:tz (mirrors entryDates.ts/entryDisplay.ts)"
    - "Distinct-date Set<string> counting instead of range-length summing, so overlapping episodes never double-count"
    - "Lazy year-config inheritance: resolveYearConfig reads sibling rows client-side, never writes a row as a side effect of viewing"
    - "Thin TanStack Query hook wrapping an src/api/ seam function (useYearConfigs mirrors useParents: staleTime 1h, no focus refetch)"

key-files:
  created:
    - src/lib/quota/dateRange.ts
    - src/lib/quota/usedDays.ts
    - src/lib/quota/yearConfig.ts
    - src/lib/quota/overview.ts
    - src/hooks/useYearConfigs.ts
    - src/components/QuotaCard.tsx
    - src/guards/configApiSurface.test.ts
  modified:
    - src/api/config.ts
    - src/routes/Overview.tsx
    - src/routes/History.flows.test.tsx
    - src/routes/Log.flows.test.tsx
    - .github/workflows/deploy.yml

key-decisions:
  - "usedDaysForParent unions distinct dates across children (Assumption A1 adopted) — two children sick on the same day count as one day against the per-parent cap, not two."
  - "eachYmdInclusive uses a pure integer Y/M/D incrementer with a 100000-iteration ceiling — no Date object is ever constructed from a stored date string (Pitfall 2/3)."
  - "Overview's archived-child card visibility (D-06) is implemented in Task 2, but the archived visual treatment (the ' (archived)' suffix, dimmed row) is explicitly deferred to plan 03-02 per the plan's own action text."

patterns-established:
  - "Quota math lives in exactly one place (src/lib/quota/) — the Overview route only renders buildOverview's output; no re-derivation in components."

requirements-completed: [QUOTA-01, QUOTA-03, QUOTA-04, CONF-03]

coverage:
  - id: D1
    description: "Overview grid: one QuotaCard per child, each row {ParentName} {used} / {limit}, limit sourced from a year_configs row via resolveYearConfig — never a code literal"
    requirement: "QUOTA-01"
    verification:
      - kind: unit
        ref: "src/lib/quota/overview.test.ts#buildOverview — the pure Overview view-model (D-03)"
        status: pass
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the quota grid renders real used/limit figures (Task 1 tracer)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Home screen composes children x parents into the Overview grid, replacing the Phase 1 placeholder while keeping the Log sick day CTA"
    requirement: "QUOTA-03"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the quota grid renders real used/limit figures (Task 1 tracer)"
        status: pass
    human_judgment: false
  - id: D3
    description: "usedDays/usedDaysForParent count distinct YYYY-MM-DD calendar dates only — no stored counter, no range-length summing, overlapping episodes count a shared date once"
    requirement: "QUOTA-04"
    verification:
      - kind: unit
        ref: "src/lib/quota/usedDays.test.ts#usedDays — distinct-date union (D-01, Pitfall 7)"
        status: pass
      - kind: unit
        ref: "src/lib/quota/dateRange.test.ts#eachYmdInclusive — DST boundaries (Pitfall 3)"
        status: pass
    human_judgment: false
  - id: D4
    description: "resolveYearConfig: exact-year hit wins, otherwise lazy inheritance from the most recent prior year (or the earliest row overall), never writing a row as a side effect of viewing"
    requirement: "CONF-03"
    verification:
      - kind: unit
        ref: "src/lib/quota/yearConfig.test.ts#resolveYearConfig — lazy inheritance (D-16, CONF-03)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Overview loading/error/zero-children states and the archived-child card visibility rule (D-06)"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — loading state (Task 2)"
        status: pass
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — load failure (Task 2)"
        status: pass
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — zero children (Task 2, D-08)"
        status: pass
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — archived-child card visibility (D-06, Task 2)"
        status: pass
    human_judgment: false
  - id: D6
    description: "configApiSurface guard fences src/api/config.ts to year_configs/parents with no delete call; CI runs npm run test:tz on every push/PR"
    verification:
      - kind: unit
        ref: "src/guards/configApiSurface.test.ts"
        status: pass
      - kind: other
        ref: "grep -c \"test:tz\" .github/workflows/deploy.yml"
        status: pass
    human_judgment: false

# Metrics
duration: 20min
completed: 2026-09-12
status: complete
---

# Phase 3 Plan 1: Quota Engine Tracer Summary

**Distinct-date quota counting engine (`src/lib/quota/`) wired end to end onto a real Overview grid, replacing the Phase 1 placeholder — proven under both the host timezone and `TZ=America/Los_Angeles`.**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-09-12
- **Tasks:** 2
- **Files modified:** 15 (11 created, 4 modified across the two tasks)

## Accomplishments

- Built the whole `src/lib/quota/` engine as pure, DST/TZ-immune modules: `eachYmdInclusive` (integer Y/M/D stepping, no `Date` ever built from a stored string), `usedDays`/`usedDaysForParent` (distinct-date `Set`, never a range-length sum), `resolveYearConfig` (lazy year inheritance, D-16), and `buildOverview` (the pure view-model — the UI only renders its output).
- Wired the whole path: PocketBase `year_configs` → `listYearConfigs` on `src/api/config.ts` → `useYearConfigs` hook → the quota engine → `QuotaCard` → the real `Overview.tsx`, replacing the Phase 1 placeholder while keeping the "Log sick day" CTA verbatim.
- Proved the fixture from the plan's `<behavior>` block end to end: two overlapping episodes for Anna/Mila (2–5 Mar, 4–7 Mar) render `6 / 15`, not `8 / 15` — the distinct-date union is real, not aspirational.
- Added the Overview's loading/error/zero-children states and the D-06 archived-child visibility rule (an archived child only gets a card when it has an episode in the viewed year).
- Fenced `src/api/config.ts` with `configApiSurface.test.ts` (no delete call, no collection beyond `year_configs`/`parents`) and closed the CI gap flagged in 03-RESEARCH Pitfall 10 — `npm run test:tz` now runs in CI alongside `npm test`.

## Task Commits

Each task followed RED → GREEN (TDD):

1. **Task 1: Tracer — a logged sick day becomes a real day count on the Overview**
   - `5dcdd9a` (test) — failing tests for the quota engine tracer
   - `bde7361` (feat) — quota engine wired end to end on the Overview
2. **Task 2: Overview load, error and zero-children states; fence the config seam; run the TZ suite in CI**
   - `6ae1fde` (test) — failing tests for Overview load/error/empty states
   - `9c7377f` (feat) — Overview load/error/empty states; CI runs test:tz

_No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges._

## Files Created/Modified

- `src/lib/quota/dateRange.ts` (+`.test.ts`) - `eachYmdInclusive` — DST/TZ-immune inclusive date enumeration
- `src/lib/quota/usedDays.ts` (+`.test.ts`) - distinct-date counting per parent+child and per parent
- `src/lib/quota/yearConfig.ts` (+`.test.ts`) - `resolveYearConfig` — lazy prior-year inheritance
- `src/lib/quota/overview.ts` (+`.test.ts`) - `buildOverview` — the pure Overview view-model
- `src/api/config.ts` - added `listYearConfigs()`
- `src/hooks/useYearConfigs.ts` - TanStack Query wrapper over `listYearConfigs`
- `src/components/QuotaCard.tsx` (+`.module.css`) - presentational card rendering one child's parent rows
- `src/routes/Overview.tsx` (+`.module.css`) - the real quota screen (grid + loading/error/empty states)
- `src/routes/Overview.flows.test.tsx` - rendered end-to-end flow tests for the quota grid and its states
- `src/guards/configApiSurface.test.ts` - source-scan guard fencing the config API seam
- `src/routes/History.flows.test.tsx`, `src/routes/Log.flows.test.tsx` - extended the `../api/config` mock factory with `listYearConfigs`
- `.github/workflows/deploy.yml` - added the `npm run test:tz` CI step

## Decisions Made

- Adopted Assumption A1 (03-RESEARCH): `usedDaysForParent` unions distinct dates across children for the per-parent cap figure — two children sick on the same day consume one day against the 35-day cap, not two. Flagged in the plan's `flagged_assumptions` for end-of-phase human confirmation; a dedicated fixture pins this behavior either way (`usedDays.test.ts`).
- `eachYmdInclusive` implemented as a pure integer Y/M/D incrementer (not `Date.UTC` stepping) — matches D-02's "no `Date` object" wording most literally and mirrors the plan's code example.
- Kept the archived-child visual treatment (the " (archived)" title suffix, dimmed row) out of this plan even though `QuotaCard`'s `muted` prop already exists — the plan's own action text defers that treatment to 03-02; only the D-06 card-visibility rule (include if in-year episode, omit otherwise) is implemented here.

## Deviations from Plan

None — plan executed exactly as written. The two RED/GREEN task cycles matched the plan's task boundaries; no Rule 1-4 auto-fixes were needed and no architectural questions arose.

## Issues Encountered

- The first `Overview.flows.test.tsx` draft used `vi.useFakeTimers()` (faking all timers, not just `Date`) to freeze "today" inside the fixture year; this made `findByText`/`waitFor` time out because testing-library's internal polling relies on real `setTimeout`. Fixed by scoping the fake to `vi.useFakeTimers({ toFake: ['Date'] })`, which freezes only `Date` construction and leaves the async query polling on real timers. No production code was affected — test-only fix, folded into the same RED/GREEN cycle before the first commit.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The quota engine (`src/lib/quota/`) and its view-model contract (`OverviewCell`/`OverviewChildCard`/`OverviewModel`) are stable foundations for 03-02 (state markers: `near`/`at_limit`/`over`), 03-03 (year switching, needs-attention list), 03-04 (over-limit save gate), and 03-05 (Settings limits/parent-rename UI) — all four listed in this plan's `## Artifacts this phase produces` table as building directly on these modules.
- `useYearConfigs` and `listYearConfigs` are in place; 03-05 adds the write half (`upsertYearConfig`, `renameParent`) to the same `src/api/config.ts` seam, already fenced by `configApiSurface.test.ts`.
- No blockers. The per-parent cap semantics (Assumption A1) and the archived-child visual treatment (deferred to 03-02) are the two open items carried forward, both already flagged in the plan's `flagged_assumptions`.

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-12*
