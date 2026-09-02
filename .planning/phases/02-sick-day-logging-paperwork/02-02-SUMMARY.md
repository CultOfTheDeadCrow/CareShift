---
phase: 02-sick-day-logging-paperwork
plan: 02
subsystem: ui
tags: [react, date-string, zod, tanstack-query, css-modules, vitest, source-scan-guard]

requires:
  - phase: 02-sick-day-logging-paperwork
    provides: "plan 02-01 — entries collection, src/api/entries.ts (update/delete), src/schemas/entry.ts (entryPatch + status enums), useEntries/useEntryMutations, useParents, src/lib/entryDisplay.ts (formatDateRange), EntryForm create mode, /log + /history routes, Dialog/ListRow/Button/SkeletonRow/ErrorCard"
provides:
  - "src/lib/entryDates.ts — validateEntryDates: pure end-before-start / cross-year / outside-current-year rule with a fixed, documented evaluation order; no Date built from an argument"
  - "src/lib/entryOverlap.ts — findOverlap: pure inclusive-range, same-child any-parent, self-excluding overlap predicate against the already-loaded list"
  - "src/lib/entryStatus.ts — NOTE_OPTIONS / SUBMISSION_OPTIONS (single source of render order + radio/badge labels) and statusTone three-state mapping"
  - "src/components/StatusBadge.tsx — dot + label read-only status indicator (used by 02-03's history row)"
  - "src/components/StatusFields.tsx — the shared paired status radio groups (reused by 02-03's bottom sheet)"
  - "--color-status-attention (#9A5B00) in src/styles/tokens.css — the only new Phase 2 token"
  - "/log?id=<id> edit mode — the episode detail view: pre-fills every field, both status groups, a changed-keys-only patch, and a permanent delete behind a confirm dialog with a visible failure path"
  - "same-child overlap warning Dialog on both create and edit — primary confirm, still saveable (LOG-09)"
  - "src/guards/entryFormState.test.ts — source-scan wiring guard with per-detector canaries"
affects: [phase-02-plan-03, phase-03-quota-engine]

actuals:
  tokens: 12700
  tasks: 3
  commits: 8

tech-stack:
  added: []
  patterns:
    - "Pure date-rule module returning a discriminated error union; rule evaluation order is part of the documented contract so the message a user sees is deterministic when two rules break at once"
    - "Client-side overlap predicate takes the already-loaded list as an argument and runs no query (D-25); fenced by a grep in the guard test that no fetch symbol appears in a non-comment line"
    - "A single exported ordered option list is the only source of status render order + labels; StatusFields maps over it and a guard asserts no raw status literal appears in the component"
    - "Edit form keyed by episode id in the route so useState initialisers re-run when switching episodes"

key-files:
  created:
    - "src/lib/entryDates.ts"
    - "src/lib/entryDates.test.ts"
    - "src/lib/entryOverlap.ts"
    - "src/lib/entryOverlap.test.ts"
    - "src/lib/entryStatus.ts"
    - "src/lib/entryStatus.test.ts"
    - "src/components/StatusBadge.tsx"
    - "src/components/StatusBadge.module.css"
    - "src/components/StatusFields.tsx"
    - "src/components/StatusFields.module.css"
    - "src/guards/entryFormState.test.ts"
  modified:
    - "src/components/EntryForm.tsx"
    - "src/components/EntryForm.module.css"
    - "src/routes/Log.tsx"
    - "src/routes/Log.module.css"
    - "src/styles/tokens.css"
    - "src/hooks/useEntries.ts"

key-decisions:
  - "entryDates.ts rule order is contractual and stated in the module header: (1) end-before-start, (2) cross-year, (3) outside-current-year (create only). A reversed range that also spans a year boundary reports end-before-start, never cross-year."
  - "The changed-keys-only edit patch skips the request entirely and just navigates to /history when nothing changed."
  - "Edit mode passes ALL children (incl. archived) to the chip row so an episode whose child was later archived still shows its selection; create mode passes active only."
  - "The date input min/max bound follows the episode's own year in edit mode (todayYmd()'s year in create mode), so a past-year episode stays editable — the advisory attribute never contradicts validateEntryDates."

patterns-established:
  - "Pattern: a discriminated-union rule module + a form that maps each code to verbatim UI-SPEC copy in a shared aria-describedby error slot"
  - "Pattern: overlap/duplicate detection as a pure predicate over the loaded cache, surfaced in a reused Dialog whose confirm is primary (a warning, never a block)"
  - "Pattern: source-scan guard with an explicit canary per detector so a regex drift fails loudly instead of silently passing"

requirements-completed: [LOG-02, LOG-04, LOG-05, LOG-06, LOG-07, LOG-09, DOC-01, DOC-02, DOC-03]

coverage:
  - id: D1
    description: "validateEntryDates — end-before-start / cross-year / outside-current-year rule with fixed ordering; no Date constructed from a stored value"
    requirement: "LOG-05"
    verification:
      - kind: unit
        ref: "src/lib/entryDates.test.ts (11 cases, green under npm run test:tz)"
        status: pass
    human_judgment: false
  - id: D2
    description: "EntryForm mirrors an empty last-day onto the start, runs validateEntryDates after the schema parse and before onSubmit, and blocks in a shared error slot with the verbatim UI-SPEC strings"
    requirement: "LOG-02"
    verification:
      - kind: unit
        ref: "src/guards/entryFormState.test.ts#runs the date validator before handing the values upward"
        status: pass
      - kind: manual_procedural
        ref: "WINDOWS.md #6 — dev-server: 2026-12-20 → 2027-01-03 shows the cross-year message, Save inert, no network request"
        status: unknown
    human_judgment: true
    rationale: "The 'no network request' and inline-block behaviour is a rendered-flow assertion; this repo has no React component-test harness (deliberate). Batched to end-of-phase per human_verify_mode."
  - id: D3
    description: "Create-mode current-year date bound (D-10) — min/max on both native inputs from todayYmd()'s year; a backfill earlier in the year saves, another year is refused"
    requirement: "LOG-04"
    verification:
      - kind: unit
        ref: "src/lib/entryDates.test.ts#current-year bound (fake-timer cases)"
        status: pass
    human_judgment: false
  - id: D4
    description: "/log?id=<id> edit mode is the detail view — pre-fills every stored field, renders both status radio groups, writes a changed-keys-only patch"
    requirement: "LOG-06"
    verification:
      - kind: unit
        ref: "src/guards/entryFormState.test.ts#resets the edit mutation; npm run build (tsc) — EntryFormInitial wiring"
        status: pass
      - kind: manual_procedural
        ref: "WINDOWS.md #8 — dev-server: edit child/parent/both dates/both statuses/note, save, reopen, confirm persistence"
        status: unknown
    human_judgment: true
    rationale: "Full field round-trip through PocketBase is a rendered + network flow with no automated harness in this repo. Batched to end-of-phase."
  - id: D5
    description: "Both paperwork statuses settable from the edit form; note and submission are independent fields with a fixed option order"
    requirement: "DOC-01"
    verification:
      - kind: unit
        ref: "src/lib/entryStatus.test.ts (8 cases — three entries each, order matches the schema enums, tone mapping, verbatim labels)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Permanent delete (LOG-07 / D-22) behind a reused confirm Dialog whose failure path keeps the dialog open with the delete-failure copy"
    requirement: "LOG-07"
    verification:
      - kind: unit
        ref: "src/guards/entryFormState.test.ts#resets the remove mutation / delete dialog keeps the destructive variant"
        status: pass
      - kind: manual_procedural
        ref: "WINDOWS.md #7 — dev-server: PocketBase stopped, confirm delete leaves the dialog open showing the failure copy"
        status: unknown
    human_judgment: true
    rationale: "Dialog-stays-open-on-error is a rendered interaction; no component-test harness. Batched to end-of-phase."
  - id: D7
    description: "findOverlap — same child under any parent, inclusive ranges sharing a day, skips the episode being edited by id; a different child never warns"
    requirement: "LOG-09"
    verification:
      - kind: unit
        ref: "src/lib/entryOverlap.test.ts (11 cases incl. adjacency, containment, cross-parent, self-exclusion, returns the existing entry)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Overlap warning Dialog on both create and edit — verbatim UI-SPEC copy naming the other parent/child/range, PRIMARY confirm (a warning, not a block), 'Save anyway' replays the held values"
    requirement: "LOG-09"
    verification:
      - kind: unit
        ref: "src/guards/entryFormState.test.ts#runs the overlap predicate on the submit path / overlap dialog confirm is not destructive"
        status: pass
      - kind: manual_procedural
        ref: "WINDOWS.md #8 — dev-server: overlapping episode for the same child under the other parent warns and still saves; different child shows no dialog"
        status: unknown
    human_judgment: true
    rationale: "Rendered dialog + replayed mutation flow; no component-test harness. Batched to end-of-phase."
  - id: D9
    description: "--color-status-attention token + StatusBadge + StatusFields (shared radio-group pair for 02-03's sheet); noThirdPartyAssets stays green"
    requirement: "DOC-02"
    verification:
      - kind: unit
        ref: "src/guards/noThirdPartyAssets.test.ts + tokens.css --color- count +1"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-09-02
status: complete
---

# Phase 2 Plan 02: Sick-Day Form Lifecycle Summary

**The `/log` route is now the whole episode lifecycle — a documented-order date rule module that refuses a cross-year or reversed range inline with verbatim copy, an edit mode that is also the detail view (every field, both paperwork statuses, a changed-keys-only patch), a permanent delete behind a confirm dialog with a visible failure path, and a same-child overlap warning that names the clash and still lets the save through.**

## Performance

- **Duration:** ~50 min
- **Started:** 2026-09-02T12:30Z (approx)
- **Completed:** 2026-09-02T10:50Z (UTC, approx)
- **Tasks:** 3 (all TDD — RED test commit then GREEN implementation commit)
- **Files created/modified:** 17 (11 created, 6 modified)

## Accomplishments

- **`src/lib/entryDates.ts` — `validateEntryDates`.** Pure, no React import, no `Date` constructed from an argument (the year check compares the first four characters of each string). Three rules in a fixed, header-documented order — end-before-start, then cross-year, then (create only) outside-current-year — so the message a parent sees is deterministic when two rules break at once. 11 co-located cases, green under `npm run test:tz`; the `enforceCurrentYear` cases drive the clock with vitest fake timers so the suite does not rot on 1 January.
- **`EntryForm` wiring.** An empty last-day field is mirrored onto the start *before* both the schema parse and the date rules (LOG-02 / D-09), so a lone 31 December never trips the year rules. `validateEntryDates` runs after `entryInput.safeParse` and before `onSubmit`, rendering the returned message in one shared slot beneath the date block that both inputs reference via `aria-describedby`. Create mode enforces the current-year bound; edit mode does not (D-10). Native `min`/`max` follow the current year in create mode and the episode's own year in edit mode.
- **Edit mode = the detail view (D-19).** `Log.tsx` reads `?id=`, finds the entry in the loaded `useEntries()` cache (skeleton while the list is still loading, load-failure card when the id is genuinely absent), and renders `EntryForm mode="edit"` pre-filled with every stored field plus the two `StatusFields` radio groups. Submit builds a patch of only the keys whose value changed and calls the edit mutation; a no-op edit just navigates to `/history`. `edit.reset()` / `remove.reset()` run on every submit and every dialog open/close.
- **`src/lib/entryStatus.ts`.** `NOTE_OPTIONS` / `SUBMISSION_OPTIONS` — the single source of status render order and both label vocabularies (radio + badge), typed against the `NoteStatus` / `SubmissionStatus` unions. `statusTone` maps the six values to `attention` / `done` / `muted`. 8 co-located cases assert the arrays match the schema enums in order and the labels match the UI-SPEC tables character for character.
- **`StatusBadge` + `StatusFields` + one token.** `StatusFields` is the shared paired radio groups (two distinct radio `name`s, rows mapped from the option arrays — no raw status literal in the component), factored out now because plan 02-03's bottom sheet renders the same pair. `--color-status-attention: #9A5B00` is the only new token in Phase 2 (5.9:1 on white).
- **Delete (LOG-07 / D-22).** A separated destructive "Delete episode" button in edit mode opens the reused `Dialog` with verbatim UI-SPEC copy (child name + `formatDateRange`). On failure the delete-failure copy renders inside the still-open dialog; on success it navigates to `/history` and the mutation's own `onSuccess` invalidates `['entries']`. Permanent — no tombstone (D-22).
- **`src/lib/entryOverlap.ts` — `findOverlap`.** Pure inclusive-range lexical test, same child under any parent (D-24), skips the episode being edited by id, runs no query. Wired into `Log.tsx`'s submit path on both create and edit (D-25) against the already-loaded list; on a hit it holds the clashing entry and opens the overlap `Dialog` (verbatim copy naming the other parent, child and range) with a **primary** confirm — LOG-09 is a warning, not a block. "Save anyway" replays the held values, "Go back" leaves the form untouched. 11 co-located cases.
- **`src/guards/entryFormState.test.ts`.** Source-scan wiring guard (comment-stripped, like `childrenScreenState.test.ts`): asserts `validateEntryDates` and `findOverlap` are called, all three mutations are reset in `Log.tsx`, the overlap dialog's confirm is not `destructive` and the delete dialog's is — each detector with a canary against a synthetic snippet.
- **Suite: 182/182 (`npm test`), 182/182 (`npm run test:tz`), lint clean, build clean.** All 7 guard files green (`migrationRules`, `noLimitLiterals`, `noThirdPartyAssets`, `childrenApiSurface`, `childrenScreenState`, `entriesApiSurface`, `entryFormState`).

## Task Commits

1. **Task 1: date rules** — `9b8bdd9` (test: RED) → `dd7fcd8` (feat: GREEN — `entryDates.ts` + `EntryForm` wiring)
2. **Task 2: edit mode + statuses + delete** — `7b96c18` (test: RED) → `5174d2c` (feat: GREEN — `entryStatus.ts`, `StatusBadge`, `StatusFields`, token, `EntryForm` edit mode, `Log.tsx` edit + delete)
3. **Task 3: overlap warning** — `45e310a` (test: RED) → `7f1648a` (feat: GREEN — `entryOverlap.ts`, `Log.tsx` overlap wiring, `entryFormState` guard)
4. **Rule 1 fix:** `9353347` — key `EntryForm` by episode id so switching episodes resets state

**Plan metadata:** (this commit) (docs: complete plan)

## Files Created/Modified

See frontmatter `key-files`. Highlights:
- `src/lib/entryDates.ts` / `entryOverlap.ts` / `entryStatus.ts` — the three pure rule modules Phase 3 and plan 02-03 build on
- `src/components/StatusFields.tsx` — the shared status radio-group pair (02-03's sheet reuses it verbatim)
- `src/routes/Log.tsx` — now owns create + edit + delete + the overlap dialog
- `src/styles/tokens.css` — `--color-status-attention` (the single Phase 2 token)

## Decisions Made

- **Rule-ordering contract in `entryDates.ts`** — end-before-start is evaluated first, then cross-year, then outside-current-year. Stated in the module header. `validateEntryDates('2027-01-01','2026-12-31', …)` returns `end_before_start`, never `cross_year`, so the parent-facing message is deterministic.
- **No-op edit short-circuits** — when the changed-keys patch is empty, `Log.tsx` navigates straight to `/history` with no PATCH request.
- **`useEntries` re-exports `NoteStatus` / `SubmissionStatus`** so components keep to the D-04 layering (screens/components never import from `src/api/`). `src/lib/entryStatus.ts` imports the unions from `src/api/types` directly, matching the `childDisplay.ts` precedent for a pure lib module.
- **Edit mode passes all children (incl. archived) to the chip row**; create mode passes active only.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `useEntries` did not re-export the status union types**
- **Found during:** Task 2 (`npm run build`)
- **Issue:** `src/hooks/useEntries.ts` re-exported only `Entry`; `EntryForm`, `StatusBadge` and `StatusFields` need `NoteStatus` / `SubmissionStatus` and the D-04 layering forbids components importing from `src/api/`.
- **Fix:** Extended the existing `export type { … } from '../api/types'` line in `useEntries.ts` to include `NoteStatus, SubmissionStatus`.
- **Files modified:** `src/hooks/useEntries.ts` (one line)
- **Verification:** `npm run build` exits 0; lint clean.
- **Committed in:** `5174d2c` (Task 2 commit)

**2. [Rule 1 - Bug] `EntryForm` not keyed by episode id — stale form when switching episodes**
- **Found during:** Task 3 review of the `/log?id=` navigation flow
- **Issue:** Navigating `/log?id=A` → `/log?id=B` (or `/log` → `/log?id=X`) reuses the same `EntryForm` instance; its `useState` initialisers never re-run, so the previous episode's values stay on screen.
- **Fix:** `key={editId ?? 'create'}` on `<EntryForm>` in `Log.tsx`, mirroring the `Children.tsx` `ChildForm` key discipline.
- **Files modified:** `src/routes/Log.tsx`
- **Verification:** lint + build + `entryFormState` guard all green.
- **Committed in:** `9353347`

---

**Total deviations:** 2 (1 blocking-issue class, 1 bug). Both necessary for correctness. No scope change — the three pure modules, the shared status controls, edit mode, delete and the overlap dialog are all exactly as planned.

## Issues Encountered

- **`node_modules` absent in the fresh worktree.** Symlinked `node_modules` from the main checkout (same `package.json` at the shared base commit) rather than a full `npm ci`. No lockfile change, no package added.
- **`entryFormState` guard's first draft matched dialogs by their copy string**, which lives in a top-of-file `const`, not inside the `<Dialog>` JSX. Switched the guard to key blocks off the `onConfirm={confirmOverlap}` / `onConfirm={confirmDelete}` handler references instead. Resolved before the Task 3 GREEN commit.

## Manual dev-server checks (batched to end-of-phase per `human_verify_mode`)

The plan's `<acceptance_criteria>` name three dev-server checks and Task 2/3 carry `<human-check>` blocks. This repo has no React component-test harness (deliberate — carried from Phase 1), so these are recorded for the end-of-phase human pass, alongside `WINDOWS.md` #5:

- **#6 — cross-year no-request:** create mode, first day `2026-12-20`, last day `2027-01-03` → the cross-year message shows under the date block, Save stays inert, no network request. **Not yet run.**
- **#7 — delete-failure dialog:** with PocketBase stopped, confirm delete → the dialog stays open and shows "Couldn't delete this episode…". **Not yet run.**
- **#8 — edit round-trip + overlap:** edit every field of a saved episode and confirm persistence; log an overlapping episode for the same child under the other parent (primary-button warning naming the other parent/child/range, still saves); a different child on the same dates shows no dialog. **Not yet run.**

## User Setup Required

None — no new external service configuration. The existing `VITE_PB_URL` env var (Phase 1) is the only requirement; `deploy/README.md` documents exporting it for local dev/build.

## Next Phase Readiness

- **Plan 02-03** (History filters + status badges + inline status sheet) can build directly on: `StatusBadge` (drop into the history row meta-row), `StatusFields` (embed verbatim in the bottom sheet), `entryStatus.ts` (`NOTE_OPTIONS` / `SUBMISSION_OPTIONS` / `statusTone`), and `--color-status-attention`. The `/log?id=` edit route is the row-body tap target it will wire.
- **Phase 3** quota engine: `entries.startDate` / `endDate` are now guaranteed same-year — `validateEntryDates` refuses a cross-year range at entry, so year scoping stays a plain `start_date` prefix check.
- **Carried forward:** the three end-of-phase dev-server checks above (`WINDOWS.md` #6–#8) plus #5 from 02-01; and the still-pending VPS PocketBase live-probe re-run from Phase 1.

## Self-Check: PASSED

- All 11 created files present on disk (verified via `ls`).
- All 7 task commits present in `git log f86efbd..HEAD` (`9b8bdd9`, `dd7fcd8`, `7b96c18`, `5174d2c`, `45e310a`, `7f1648a`, `9353347`).
- `npm test` 182/182, `npm run test:tz` 182/182, `npm run lint` clean, `npm run build` exits 0; all 7 guard files green.

---
*Phase: 02-sick-day-logging-paperwork*
*Completed: 2026-09-02*
