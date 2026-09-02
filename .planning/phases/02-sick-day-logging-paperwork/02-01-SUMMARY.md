---
phase: 02-sick-day-logging-paperwork
plan: 01
subsystem: database
tags: [pocketbase, migration, relation-field, tanstack-query, zod, react-router, date-utc, vitest]

requires:
  - phase: 01-shared-household-account
    provides: "children / parents / year_configs collections, the src/api seam (children.ts, map.ts, ids.ts, errors.ts, dates.ts), src/schemas/date.ts (ymd), useChildren hook pattern, Dialog/ListRow/Button/Input/ErrorCard/SkeletonRow, BottomNav + navItems, RequireSession router, the design tokens and the four build guards"
provides:
  - "entries PocketBase collection (migration 1756400900) — child/parent relations, date columns, text status columns, all five rules explicit, deleteRule GRANTED"
  - "scripts/verify-entries-collection.sh — re-runnable live probe of the collection shape, rules, date round-trip and unauthenticated lockout"
  - "src/api/entries.ts — listEntries / createEntry / updateEntry / deleteEntry (the only entries SDK caller)"
  - "src/api/map.ts mapEntryRecord + src/api/types.ts Entry / NoteStatus / SubmissionStatus"
  - "src/schemas/entry.ts — entryInput / entryPatch, both status enums, ymd reused for both dates"
  - "src/hooks/useEntries.ts (list + add/edit/remove, cache prepend on add) and src/hooks/useParents.ts"
  - "src/lib/entryDisplay.ts — dayCount / dayCountLabel / formatDateRange (pure Date.UTC, DST-independent; the primitive Phase 3's quota engine reuses)"
  - "/log create route + /history list route, History as the 2nd bottom-nav item, HistoryIcon glyph"
  - "src/components/EntryForm, ChildChips, ParentSegmented"
  - "src/guards/entriesApiSurface.test.ts"
affects: [phase-02-plan-02, phase-02-plan-03, phase-03-quota-engine, phase-03-overview-grid]

actuals:
  tokens: 21000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "PocketBase relation fields authored via the plain-object migration form ({ type: 'relation', collectionId, cascadeDelete, maxSelect, minSelect }) — verified accepted by v0.40.1"
    - "deleteRule GRANTED on a collection whose rows the app hard-deletes, fenced in source by a per-collection api-surface guard"
    - "Inclusive day count computed from Date.UTC integers split out of YYYY-MM-DD strings — no Date(string), DST-independent, TZ-tested"
    - "Schema/column bound parity asserted by reading the migration file from the schema test (child.ts precedent extended to entry.ts)"

key-files:
  created:
    - "pb_migrations/1756400900_create_entries.js"
    - "scripts/verify-entries-collection.sh"
    - "src/api/entries.ts"
    - "src/schemas/entry.ts"
    - "src/hooks/useEntries.ts"
    - "src/hooks/useParents.ts"
    - "src/lib/entryDisplay.ts"
    - "src/components/EntryForm.tsx"
    - "src/components/ChildChips.tsx"
    - "src/components/ParentSegmented.tsx"
    - "src/routes/Log.tsx"
    - "src/routes/History.tsx"
    - "src/api/entries.test.ts"
    - "src/schemas/entry.test.ts"
    - "src/lib/entryDisplay.test.ts"
    - "src/guards/entriesApiSurface.test.ts"
  modified:
    - "src/api/types.ts"
    - "src/api/map.ts"
    - "src/api/map.test.ts"
    - "src/components/icons/index.tsx"
    - "src/routes/navItems.ts"
    - "src/App.tsx"
    - "src/guards/migrationRules.test.ts"
    - "deploy/README.md"

key-decisions:
  - "Task 1 resolved Option A: start_date/end_date as PocketBase `date` columns (reuse nullableYmd), child/parent as `relation` (maxSelect 1, cascadeDelete false), note_status/submission_status as plain `text` with the enum in zod only"
  - "A1 RESOLVED live: the plain-object `relation` field form works in a v0.40.1 JS migration — no `new RelationField({...})` fallback needed"
  - "A2 RESOLVED live: a bare \"YYYY-MM-DD\" string round-trips through a required `date` column ('2026-03-04' -> '2026-03-04 00:00:00.000Z' -> stripped by nullableYmd) — no `text`-column fallback needed"
  - "verify-entries-collection.sh asserts the GET-list lockout as 'zero rows returned' rather than a bare non-2xx, because PocketBase applies a non-null listRule as a row filter (200 + empty items) — same as the children collection"

patterns-established:
  - "Pattern: entries api module copies children.ts structure but exposes a delete; entriesApiSurface.test.ts fences that delete to the entries collection only"
  - "Pattern: a live-instance probe script (superuser auth + throwaway user/record + curl) proves every ASSUMED migration/API fact before app code depends on it"

requirements-completed: [LOG-01, LOG-02, LOG-03, LOG-08, DOC-01, DOC-02]

coverage:
  - id: D1
    description: "entries collection exists with child/parent relations, date columns, text status columns, all five rules explicit and deleteRule granted"
    requirement: "LOG-01"
    verification:
      - kind: integration
        ref: "scripts/verify-entries-collection.sh (live probe against local PocketBase v0.40.1)"
        status: pass
      - kind: unit
        ref: "src/guards/migrationRules.test.ts (five-rule assertion iterates the entries migration)"
        status: pass
    human_judgment: false
  - id: D2
    description: "createEntry writes a single row with client id, pending/not_submitted defaults, start-date mirrored onto an empty end; duplicate-id retry recovered with a read"
    requirement: "LOG-01"
    verification:
      - kind: unit
        ref: "src/api/entries.test.ts#createEntry (7 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Single-day episode: empty last-day field stores end_date == start_date and History reads '1 day'"
    requirement: "LOG-02"
    verification:
      - kind: unit
        ref: "src/api/entries.test.ts#mirrors the start date into end_date; src/lib/entryDisplay.test.ts#is 1 for a single day"
        status: pass
    human_judgment: false
  - id: D4
    description: "Inclusive, DST-independent day count and the three date-range display shapes"
    requirement: "LOG-03"
    verification:
      - kind: unit
        ref: "src/lib/entryDisplay.test.ts (passes under npm run test:tz, both 2026 DST dates)"
        status: pass
    human_judgment: false
  - id: D5
    description: "listEntries requests sort '-start_date,id' so History is newest-first with a stable tiebreaker; rows rendered in server order, no client re-sort"
    requirement: "LOG-08"
    verification:
      - kind: unit
        ref: "src/api/entries.test.ts#maps rows to Entry DTOs and requests the newest-first sort with a page limit"
        status: pass
    human_judgment: false
  - id: D6
    description: "New episode stored with note_status 'pending' and submission_status 'not_submitted', applied inside createEntry"
    requirement: "DOC-01"
    verification:
      - kind: unit
        ref: "src/api/entries.test.ts#writes the pending / not_submitted defaults when the input omits both statuses"
        status: pass
    human_judgment: false
  - id: D7
    description: "Unauthenticated GET / POST / PATCH / DELETE against /api/collections/entries/records is refused (no rows leaked, mutations 4xx)"
    requirement: "DOC-02"
    verification:
      - kind: integration
        ref: "scripts/verify-entries-collection.sh check (d)"
        status: pass
    human_judgment: false
  - id: D8
    description: "A signed-in parent reaches /log from the 4-item bottom nav, saves an episode, and sees it as the newest /history row with a formatted range + day count"
    verification:
      - kind: e2e
        ref: "manual UAT — no React component-test harness; batched to end-of-phase per human_verify_mode; WINDOWS.md id 5"
        status: unknown
    human_judgment: true
    rationale: "Rendered navigation + form + list flow has no automated harness in this repo (deliberate — no @testing-library/react); the build, lint, unit suite and the live collection probe all pass, but the browser flow itself needs a human."

duration: 50min
completed: 2026-09-02
status: complete
---

# Phase 2 Plan 01: Sick-Day Logging Tracer Summary

**Live `entries` PocketBase collection (relations + date columns + granted deleteRule, proven by an automated probe) with the additive `src/api/entries.ts` seam, two DST-safe date helpers, and a `/log` create form that lands a saved episode as the newest row on a new `/history` bottom-nav screen.**

## Performance

- **Duration:** ~50 min
- **Started:** 2026-09-02T12:10Z (approx)
- **Completed:** 2026-09-02T12:30Z (approx)
- **Tasks:** 3 (1 decision, 1 tracer, 1 test-lock)
- **Files created/modified:** 30 (28 code/test/doc + 2 planning)

## Accomplishments

- **`entries` collection stood up and proven live.** Migration `1756400900_create_entries.js` creates the collection with `child`/`parent` as `relation` fields (maxSelect 1, cascadeDelete false), `start_date`/`end_date` as `date`, `note_status`/`submission_status` as `text`, `comment` optional, and all five API rules assigned explicitly — `deleteRule` **granted** to the authenticated household (LOG-07). `scripts/verify-entries-collection.sh` authenticates as superuser, inspects the schema, writes and reads back a bare-date record, checks the unauthenticated lockout, and hard-deletes the throwaway row — all PASS.
- **Both 02-RESEARCH ASSUMED items resolved with no fallback.** A1: the plain-object `relation` migration form is accepted by v0.40.1. A2: a bare `"YYYY-MM-DD"` string round-trips a *required* `date` column exactly like the optional `children.birth_date`. Recorded in `deploy/README.md` under a new "entries collection" heading.
- **Additive api seam.** `src/api/entries.ts` (list/create/update/delete) copies `children.ts` structure — idempotent client-id create with duplicate-id recovery, abort-swallowing list, `-start_date,id` sort, status defaults applied server-side in `createEntry`. `mapEntryRecord` + the `Entry` DTO keep SDK metadata out of the app. `useEntries` / `useParents` hooks mirror `useChildren`; `useEntries().add` prepends the created row into the cache (Pitfall 6).
- **Pure date helpers Phase 3 will reuse.** `src/lib/entryDisplay.ts` — `dayCount` / `dayCountLabel` / `formatDateRange`, all `Date.UTC`-from-split-integers, correct across both 2026 DST transitions, green under `npm run test:tz`.
- **UI slice.** `EntryForm` (create mode, verbatim UI-SPEC copy, native date inputs bounded to the current year, zero-children empty state), `ChildChips`, `ParentSegmented`, the `/log` route that owns the `add` mutation and navigates to `/history` on success, the `/history` newest-first list (names resolved locally, no `expand`), `HistoryIcon`, and History inserted as the 2nd bottom-nav item.
- **Slice locked by tests.** 46 new test cases across `entries.test.ts`, `map.test.ts`, `entry.test.ts`, `entryDisplay.test.ts`, `entriesApiSurface.test.ts`, plus the `migrationRules` canary. Full suite 140/140, `test:tz` 140/140, lint clean, build clean.

## Task Commits

1. **Task 1: Decision — entries column shapes (Option A)** — `33d3931` (docs)
2. **Task 2: End-to-end "log one sick day and see it in History"** — `c4af4de` (feat)
3. **Task 3: Lock the slice — unit, guard, migration canary** — `44c5d9f` (test)

**Plan metadata:** (this commit) (docs: complete plan)

## Files Created/Modified

See frontmatter `key-files`. Highlights:
- `pb_migrations/1756400900_create_entries.js` — the one-way schema of the phase
- `scripts/verify-entries-collection.sh` — the live-instance probe (re-runnable on the VPS later)
- `src/api/entries.ts` / `src/schemas/entry.ts` / `src/lib/entryDisplay.ts` — the seam + validation + pure helpers Phases 2-02/2-03 and Phase 3 build on
- `deploy/README.md` — records the A1/A2 live findings

## Decisions Made

- **Option A column shapes** (Task 1) — recorded in the plan execution log and `deploy/README.md` before any migration file was written.
- **GET-lockout assertion phrased as "zero rows returned"** rather than a bare non-2xx — PocketBase applies a non-null `listRule` as a row filter (HTTP 200 + empty `items`), identical to `children`. The security property (an unauthenticated caller sees no real rows and cannot fetch a known id; POST/PATCH/DELETE are 4xx) is fully asserted. Documented in `deploy/README.md` and a code comment.
- **Local probe superuser** minted via `./pocketbase superuser upsert probe@careshift.local …` on the throwaway local `pb_data`. The script takes credentials from `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD` env vars (never literals) and creates/deletes its own throwaway `users` record — same pattern as `verify-auth-lock.sh` Check B.

## Deviations from Plan

### Adjustments (Rule 3 — blocking-issue class, resolved inline)

**1. [Rule 3 - Blocking] verify script GET-lockout assertion adapted to PocketBase list-rule semantics**
- **Found during:** Task 2 (authoring `scripts/verify-entries-collection.sh`)
- **Issue:** The plan's step-2(d) says an unauthenticated `GET` on `/api/collections/entries/records` must be "refused (non-2xx)". PocketBase returns HTTP 200 with an empty `items` array for a list request that matches no rows under a non-null `listRule` — it never 4xxs the list endpoint. The same is true of the `children` collection.
- **Fix:** The probe asserts (i) the unauthenticated list returns zero `items`, (ii) an unauthenticated `GET` of a known record id is non-2xx (404), and (iii) `POST`/`PATCH`/`DELETE` are non-2xx. This proves the actual security property.
- **Files modified:** `scripts/verify-entries-collection.sh`, `deploy/README.md` (documented)
- **Verification:** `./scripts/verify-entries-collection.sh` exits 0; the must_haves truth "an unauthenticated GET/POST/PATCH/DELETE ... is refused" holds (no data leaks).
- **Committed in:** `c4af4de` (Task 2 commit)

**2. [Rule 3 - Blocking] `VITE_PB_URL` exported for build/probe steps**
- **Found during:** Task 2 (running `npm run build`)
- **Issue:** `src/platform/env.ts` throws at import time when `VITE_PB_URL` is unset; `.env.local` was never created (Phase 1 `deploy/README.md` documents the permission block on `.env*` writes).
- **Fix:** Exported `VITE_PB_URL=http://127.0.0.1:8090` in the shell for `npm run build` / `npm test`, exactly as `deploy/README.md` instructs. No file created.
- **Impact:** None on deliverables — this is the documented local-dev workflow.

---

**Total deviations:** 2 (both blocking-issue class, resolved inline, no scope change).
**Impact on plan:** The migration, the api seam, the helpers, the UI and the tests are all exactly as planned. Option A's two unverified assumptions both held on the live instance, so neither fallback path was taken.

## Issues Encountered

- **Background PocketBase lifecycle.** Starting `./pocketbase serve` with `&` inside a single tool call did not survive the call; moved it to a proper background process. No impact on output.

## Known Stubs

None. `EntryForm` is create-mode only by design for this tracer — edit mode, the date-validation rules (cross-year / end-before-start / current-year) and the overlap dialog are explicitly plan 02-02; the History filter row, status badges and the status sheet are plans 02-02 / 02-03. These are planned scope boundaries recorded in the plan, not stubs.

## Broken-windows ledger

- `WINDOWS.md` id 5 (`unrun-verify`, phase 02, `src/routes/History.tsx`): the rendered Log→History flow needs manual UAT — this repo has no React component-test harness (deliberate). Batched to end-of-phase per `human_verify_mode`.

## User Setup Required

None - no new external service configuration. The existing `VITE_PB_URL` env var (Phase 1) is the only requirement; `deploy/README.md` documents exporting it for local dev.

## Next Phase Readiness

- **Plan 02-02** (form lifecycle: edit mode, date validation, overlap dialog, delete, quick-log) can build directly on `EntryForm`, `src/api/entries.ts` (`updateEntry` / `deleteEntry` already exist), `src/schemas/entry.ts` (`entryPatch` ready), and `useEntryMutations().edit` / `.remove`.
- **Plan 02-03** (History filters + status badges + status sheet) builds on the `/history` route, `useEntries`, and `entryDisplay.ts`.
- **Phase 3** quota engine: `dayCount` is the counting primitive; `entries.startDate` / `endDate` are guaranteed bare "YYYY-MM-DD" and same-year (cross-year rejection lands in 02-02).
- **Deferred (carried from Phase 1):** the live probe (`verify-entries-collection.sh`) still needs a run against the deployed VPS PocketBase once the follow-up infra plan provisions it — same status as `verify-auth-lock.sh`.

## Self-Check: PASSED

- All 16 created files present on disk (verified).
- All 3 task commits present in `git log` (`33d3931`, `c4af4de`, `44c5d9f`).
- `./scripts/verify-entries-collection.sh` exits 0; `npm run lint`, `npm test` (140), `npm run test:tz` (140), `npm run build` all exit 0.

---
*Phase: 02-sick-day-logging-paperwork*
*Completed: 2026-09-02*
