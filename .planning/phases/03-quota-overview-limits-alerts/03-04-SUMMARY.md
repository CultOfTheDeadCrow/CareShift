---
phase: 03-quota-overview-limits-alerts
plan: 04
subsystem: log-save-flow
tags: [react, vitest, quota, over-limit, dialog]

# Dependency graph
requires:
  - phase: 03-quota-overview-limits-alerts
    plan: 01
    provides: "src/lib/quota/usedDays.ts (usedDays, usedDaysForParent), src/lib/quota/yearConfig.ts (resolveYearConfig/ResolvedLimits), src/hooks/useYearConfigs.ts"
  - phase: 03-quota-overview-limits-alerts
    plan: 02
    provides: "src/lib/quota/state.ts — quotaState, overOf, QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT"
provides:
  - "src/lib/quota/overLimit.ts — findOverLimit(candidate, entries, limits): OverLimitHit | null, the pure pre-save predicate"
  - "The second, over-limit Dialog gate in src/routes/Log.tsx's save flow, sequenced after the existing overlap gate"
affects: []

# Actuals (#2632)
actuals:
  tokens: 7440
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "findOverLimit is a structural sibling of src/lib/entryOverlap.ts: pure, takes the already-loaded entries list, no fetch, co-located test — same contract shape reused for a second concern"
    - "The over-limit Dialog gate is a structural copy of the Phase 2 overlap gate — same pendingValues slot, same reset/close/confirm shape, rendered as its own separate Dialog instance never merged with the overlap dialog"
    - "confirmOverlap re-enters the gate chain (runOverLimitGateThenMutate) instead of mutating directly, so overlap-then-over-limit sequencing falls out of normal control flow rather than a special-cased branch"

key-files:
  created:
    - src/lib/quota/overLimit.ts
    - src/lib/quota/overLimit.test.ts
  modified:
    - src/routes/Log.tsx
    - src/routes/Log.flows.test.tsx

key-decisions:
  - "A meter is populated on the hit only when the folded state is 'over' AND the unfolded state was not already 'over' — a standing over-limit state (e.g. an edit that only changes note status) never re-fires the dialog, per the plan's explicit behavior case."
  - "useYearConfigs is folded into Log.tsx's existing loading/failed booleans the same way parents already is (not mode-gated) — the over-limit check needs the configs list on every save, create or edit."
  - "The three dialog body variants are built entirely from the hit's ids/integers plus display names resolved from parentList/children.data — the overLimit module itself never touches display names or copy strings (D-03 layering)."

requirements-completed: [QUOTA-07]

coverage:
  - id: D1
    description: "findOverLimit boundary: 12->15 (at_limit) returns null; 14->18 returns a per-child-only hit with over:3, cap:null"
    requirement: "QUOTA-07"
    verification:
      - kind: unit
        ref: "src/lib/quota/overLimit.test.ts#findOverLimit — per-child boundary (D-04/D-11)"
        status: pass
    human_judgment: false
  - id: D2
    description: "cap-only hit (every per-child meter under its limit, total crosses the cap) and both-meters hit"
    requirement: "QUOTA-07"
    verification:
      - kind: unit
        ref: "src/lib/quota/overLimit.test.ts#findOverLimit — cap-only hit / both meters hit"
        status: pass
    human_judgment: false
  - id: D3
    description: "Edit folds the candidate by id rather than appending — widening an episode by one day reports over: 1, not the whole widened length"
    verification:
      - kind: unit
        ref: "src/lib/quota/overLimit.test.ts#findOverLimit — edit folds by id rather than appending"
        status: pass
    human_judgment: false
  - id: D4
    description: "A standing over-limit state (edit that adds no new distinct dates) returns null — the gate reports newly-crossed meters only"
    verification:
      - kind: unit
        ref: "src/lib/quota/overLimit.test.ts#findOverLimit — a standing over-limit state does not re-fire"
        status: pass
    human_judgment: false
  - id: D5
    description: "over figures are always positive whole numbers; two consecutive calls with identical arguments return deeply equal verdicts"
    verification:
      - kind: unit
        ref: "src/lib/quota/overLimit.test.ts#findOverLimit — figures are always positive whole numbers / idempotent (D-03)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Submitting a create that crosses a per-child limit opens 'This goes over a limit' and does not call create yet; landing exactly on the limit mutates directly with no dialog"
    requirement: "QUOTA-07"
    verification:
      - kind: integration
        ref: "src/routes/Log.flows.test.tsx#QUOTA-07 / D-11 — the over-limit save gate (fire / non-fire cases)"
        status: pass
    human_judgment: false
  - id: D7
    description: "'Save anyway' calls create exactly once with the same payload; 'Go back' calls no mutation"
    requirement: "QUOTA-07"
    verification:
      - kind: integration
        ref: "src/routes/Log.flows.test.tsx#QUOTA-07 / D-11 — the over-limit save gate (confirm outcomes)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The overlap dialog appears first; the over-limit dialog opens only after the overlap dialog is confirmed, as two separate dialogs"
    requirement: "QUOTA-07"
    verification:
      - kind: integration
        ref: "src/routes/Log.flows.test.tsx#QUOTA-07 / D-11 — sequencing case"
        status: pass
    human_judgment: false
  - id: D9
    description: "The three body variants (per-child-only, cap-only, both) each render their distinct verbatim text"
    requirement: "QUOTA-07"
    verification:
      - kind: integration
        ref: "src/routes/Log.flows.test.tsx#QUOTA-07 / D-11 — body variant cases"
        status: pass
    human_judgment: false
  - id: D10
    description: "320px 'Check C' visual boundary check — the over-limit dialog body in the both-meters variant with a long parent + child name wraps via overflow-wrap: anywhere rather than clipping; and a read-aloud check that no body variant implies legal entitlement"
    verification:
      - kind: manual
        ref: "03-UI-SPEC.md Backstop visual checks — Check C (4); this plan's human-check note"
        status: deferred
    human_judgment: true

# Metrics
duration: 20min
completed: 2026-09-13
status: complete
---

# Phase 3 Plan 4: Over-Limit Save Gate Summary

**`findOverLimit` — the pure pre-save predicate over the already-loaded entries list — and a second, single-purpose `Dialog` gate in the `/log` save flow that warns and always still saves (QUOTA-07, D-11).**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-09-13
- **Tasks:** 2
- **Files modified:** 4 (2 created, 2 modified)

## Accomplishments

- Built `src/lib/quota/overLimit.ts`: `findOverLimit(candidate, entries, limits)` folds a create/edit candidate into the already-loaded entries list (replace-by-id on edit, append on create) and delegates the over/at_limit/near verdict to `quotaState`/`overOf` — never an inline comparison. A meter is populated on the returned hit only when the candidate *newly* crosses into `over` (folded state `over` AND the unfolded state was not already `over`), so a standing over-limit state never re-fires the dialog.
- Covered the full behavior surface with 9 unit tests: the at_limit boundary (12→15 returns `null`), a per-child-only hit (14→18, `over: 3`), a cap-only hit (every per-child meter under its limit but the total crosses the cap), a both-meters hit, edit-folds-by-id (widening by one day reports `over: 1`, not the whole widened length), the standing-over-no-refire case, positive-integer figures, and idempotency across two identical calls.
- Added the second `Dialog` gate to `src/routes/Log.tsx` as a structural copy of the existing Phase 2 overlap gate: composed `useYearConfigs()` alongside the existing children/parents/entries queries, added module-level copy constants verbatim from the 03-UI-SPEC Copywriting Contract (`This goes over a limit` / `Save anyway` / `Go back`), and reused the existing `pendingValues` slot for "values waiting to be replayed."
- Extended `handleSubmit` so the gate order is: schema parse/date rules (already in `EntryForm`) → `findOverlap` → `findOverLimit`. `confirmOverlap` now re-enters the gate chain (`runOverLimitGateThenMutate`) instead of mutating directly, so a candidate that is both overlapping and over-limit shows the overlap dialog first and the over-limit dialog second, as two separate `Dialog` instances.
- Built the three dialog body variants (per-child-only, cap-only, both) verbatim from the 03-UI-SPEC Copywriting Contract — every figure printed comes from the hit; the component resolves only display names (parent/child), never recomputing quota math.
- Extended `src/routes/Log.flows.test.tsx` with a controllable `listYearConfigs` mock (previously hardcoded to `Promise.resolve([])`) and 8 new integration cases: fire/non-fire boundary, both confirm outcomes ("Save anyway" / "Go back"), overlap-then-over-limit sequencing, and the three body variants.

## Task Commits

1. **Task 1: findOverLimit — the pure pre-save predicate**
   - `355a76c` (feat) — `src/lib/quota/overLimit.ts` + `overLimit.test.ts`
2. **Task 2: The second save gate — the over-limit dialog in the /log flow**
   - `654835e` (feat) — `src/routes/Log.tsx` (second Dialog gate, gate-chain re-entry) + `src/routes/Log.flows.test.tsx` (controllable `listYearConfigs` mock, 8 new cases)

_Both tasks were implemented and tested together (test file + implementation in the same commit per task) rather than as separate RED/GREEN commits, mirroring the 03-02 precedent — `overLimit.ts` and its test are tightly coupled (the test file cannot type-check without the module), and `Log.tsx`'s gate logic and its flow tests were written and verified together before each commit. All new tests were run and confirmed passing before each commit. No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges._

## Files Created/Modified

- `src/lib/quota/overLimit.ts` (+`.test.ts`) - `OverLimitCandidate`, `OverLimitMeter`, `OverLimitHit`, `findOverLimit`
- `src/routes/Log.tsx` - `useYearConfigs` composed in; `runOverLimitGateThenMutate`, `closeOverLimit`, `confirmOverLimit`; `confirmOverlap` re-enters the gate chain; the second `Dialog` block; the three body-copy variants
- `src/routes/Log.flows.test.tsx` - `h.listYearConfigs` controllable mock, `YEAR_CONFIGS_2026` fixture, 8 new cases under `describe('QUOTA-07 / D-11 — the over-limit save gate', ...)`

## Decisions Made

- `findOverLimit` never resolves a display name or emits a copy string — it returns ids and integers only (`year`, `parentId`, `childId`, `child`/`cap` meters). All wording is built in `Log.tsx` from the hit plus `parentList`/`children.data`, keeping the D-03 "quota math lives in one module" rule intact even for copy composition.
- `useYearConfigs` is folded into `loading`/`failed` unconditionally (like `parents`), not gated to edit mode like `entries` — the over-limit check needs the configs list on every save attempt, create or edit.
- `confirmOverlap` was changed to call `runOverLimitGateThenMutate` instead of `runMutation` directly, so the overlap-then-over-limit sequencing (03-UI-SPEC Open Question 3) falls out of the normal gate chain rather than a special-cased "check both gates up front" branch.

## Deviations from Plan

None — plan executed as written. The `<precondition>` on Task 2 (`src/lib/quota/state.ts` and `src/lib/quota/yearConfig.ts` exist and export `quotaState` and `resolveYearConfig`) was met — both were delivered by 03-01/03-02, confirmed present before starting Task 2.

## Known Stubs

None. The gate is fully wired end to end: `findOverLimit` is exercised by real fixtures, the dialog renders from real hook data (`useYearConfigs`, `useEntries`, `useParents`, `useChildren`), and every acceptance-criteria case from the plan has a passing automated test.

## Threat Flags

None — this plan's new surface (the over-limit dialog body) was already covered by the plan's own `threat_model` (T-03-13, T-03-14) and no new trust boundary or network/auth surface was introduced.

## Issues Encountered

- The "Go back" button label collided with the screen header's existing `aria-label="Go back"` icon button (the back-navigation chevron), so the initial `screen.getByRole('button', { name: 'Go back' })` query threw a multiple-elements error. Fixed by scoping the query to `within(screen.getByRole('dialog'))` — a test-authoring fix, not a product bug (the two "Go back" affordances are intentionally distinct: one navigates back a screen, the other cancels the dialog).

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- QUOTA-07 is now fully implemented and tested; the phase's only write-path requirement is closed.
- The Check C 320px visual boundary check (both-meters body wrapping with long names) and the read-aloud legal-framing check are deferred to the phase's `human_verify_mode: end-of-phase` pass (config.json) — no blocker, since the CSS behavior (`overflow-wrap: anywhere`) is inherited unchanged from Phase 1's `Dialog.module.css` and the copy is verbatim from the checker-approved 03-UI-SPEC.
- `findOverLimit` and the gate-chain pattern (`runOverLimitGateThenMutate` re-entered from `confirmOverlap`) are stable and require no further changes for the remaining phase work (03-03, 03-05 do not touch `/log`).

## Self-Check: PASSED

- FOUND: src/lib/quota/overLimit.ts
- FOUND: src/lib/quota/overLimit.test.ts
- FOUND: src/routes/Log.tsx (modified)
- FOUND: src/routes/Log.flows.test.tsx (modified)
- FOUND: .planning/phases/03-quota-overview-limits-alerts/03-04-SUMMARY.md
- FOUND commit: 355a76c (feat, Task 1)
- FOUND commit: 654835e (feat, Task 2)

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-13*
