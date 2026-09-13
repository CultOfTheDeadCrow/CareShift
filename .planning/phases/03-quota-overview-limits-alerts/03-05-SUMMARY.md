---
phase: 03-quota-overview-limits-alerts
plan: 05
subsystem: settings-config
tags: [react, zod, tanstack-query, pocketbase, vitest, quota, settings]

# Dependency graph
requires:
  - phase: 03-quota-overview-limits-alerts
    plan: 01
    provides: "src/api/config.ts read half (listParents, getYearConfig, listYearConfigs), src/lib/quota/yearConfig.ts (resolveYearConfig), src/hooks/useYearConfigs.ts / useParents.ts"
  - phase: 03-quota-overview-limits-alerts
    plan: 03
    provides: "YearSwitcher component, src/lib/quota/yearOptions.ts (overviewYearOptions)"
provides:
  - "src/schemas/yearConfig.ts / parent.ts — the two write-path zod validators"
  - "src/api/errors.ts:isDuplicateField — the generalised duplicate-field predicate isDuplicateId now wraps"
  - "src/api/config.ts:upsertYearConfig / renameParent — the write half of the config seam"
  - "src/hooks/useYearConfigs.ts:useYearConfigMutations, src/hooks/useParents.ts:useParentMutations"
  - "Settings screen: Yearly limits + Parent names sections, above the unchanged sign-out control"
affects: []

# Actuals (#2632)
actuals:
  tokens: 13415
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "isDuplicateField(e, field) generalises the single-field duplicate-id predicate so the year_configs unique-year index rejection reuses the same shape parser as the Phase 1 duplicate-id recovery"
    - "upsertYearConfig: read-then-branch (update if a row exists, create otherwise) with duplicate-field-create-rejection recovery (re-read + update) — the two-device first-save race guard the unique year index makes possible"
    - "Two independent useParentMutations() call sites in ParentNamesSection give each of the two renames its own isPending/isError state, so a partial failure (one saves, one doesn't) is tracked and reported per field without a shared mutation object clobbering the other's status"
    - "A ref-guarded prefill effect (prefilledYearRef / prefilledRef) re-syncs form inputs from server data only on a genuine year change or the first settle — never clobbers an in-progress edit for the year currently on screen"

key-files:
  created:
    - src/schemas/yearConfig.ts
    - src/schemas/yearConfig.test.ts
    - src/schemas/parent.ts
    - src/schemas/parent.test.ts
    - src/api/config.test.ts
    - src/routes/Settings.flows.test.tsx
  modified:
    - src/api/errors.ts
    - src/api/errors.test.ts
    - src/api/config.ts
    - src/hooks/useYearConfigs.ts
    - src/hooks/useParents.ts
    - src/routes/Settings.tsx
    - src/routes/Settings.module.css

key-decisions:
  - "isDuplicateId is reimplemented as isDuplicateField(e, 'id') rather than living alongside it as separate logic — one shape parser, one predicate, both callers (id and year) share it verbatim."
  - "upsertYearConfig reads the existing row via the already-exported getYearConfig(year) before deciding create vs. update, rather than attempting create-first-then-catch-always — this makes the common case (a row already exists) a single update call with no wasted create attempt, and the duplicate-year recovery path exists purely for the two-device race."
  - "ParentNamesSection calls useParentMutations() twice (two independent useMutation instances) instead of once, so 'Save names' can report a genuine partial failure — the plan's D-17/03-UI-SPEC partial-failure contract needs per-field isPending/isError, which one shared mutation object cannot provide when both calls are in flight together."
  - "Both prefill effects (Yearly limits, Parent names) use a ref rather than a `key`-based remount, so the mutation objects (and their error/success state) survive a year change without being torn down and rebuilt — only the two number/text inputs reset."

requirements-completed: []

coverage:
  - id: D1
    description: "yearConfigInput: 0 and 366 parse; -1, 367 and 15.5 each fail with the exact message 'Enter a whole number from 0 to 366.'; a missing field fails the same way; the two fields are independent"
    requirement: "CONF-01"
    verification:
      - kind: unit
        ref: "src/schemas/yearConfig.test.ts#yearConfigInput — bounds"
        status: pass
    human_judgment: false
  - id: D2
    description: "parentNameInput trims and bounds a parent display name; PARENT_NAME_MAX equals the max declared in the parents migration (client/server drift guard)"
    verification:
      - kind: unit
        ref: "src/schemas/parent.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "isDuplicateField(e, 'year') is true for a 400 carrying a not-unique code on the year field and false for a different field/404/non-PocketBase error; isDuplicateId keeps its existing id-only behaviour"
    verification:
      - kind: unit
        ref: "src/api/errors.test.ts#isDuplicateField"
        status: pass
    human_judgment: false
  - id: D4
    description: "upsertYearConfig: an existing row gets an update and no create; a missing row gets a create; a duplicate-year create rejection is recovered by a re-read plus update; a call for one year issues no request referencing another year; never issues a delete"
    requirement: "CONF-02"
    verification:
      - kind: unit
        ref: "src/api/config.test.ts#upsertYearConfig"
        status: pass
    human_judgment: false
  - id: D5
    description: "renameParent issues a single-field display_name update through the parentNameInput schema"
    verification:
      - kind: unit
        ref: "src/api/config.test.ts#renameParent"
        status: pass
    human_judgment: false
  - id: D6
    description: "Settings Yearly limits section: fixed section/field order, both-inputs prefill, the CONF-04 disclaimer in a fixed position for both an own-row and an inherited year, the inherited-year carried-forward note, the exact save-call/no-cross-year-call/validation/failure behaviors"
    requirement: "CONF-01, CONF-02, CONF-03, CONF-04"
    verification:
      - kind: integration
        ref: "src/routes/Settings.flows.test.tsx"
        status: pass
    human_judgment: false
  - id: D7
    description: "Settings Parent names section: prefilled fixed-order inputs, a full-success save, a one-of-two rename failure reverting and reporting only the failed field, empty-name validation blocking the whole save, and propagation of a rename to another useParents consumer"
    requirement: "CONF-01"
    verification:
      - kind: integration
        ref: "src/routes/Settings.flows.test.tsx"
        status: pass
    human_judgment: false
  - id: D8
    description: "Task 3 — live probe of both write paths (parents display_name update, year_configs duplicate-year rejection shape, year_configs delete refusal) against a running PocketBase, per scripts/verify-config-writes.sh"
    verification: []
    human_judgment: true
    rationale: "Blocked at execution time: no PocketBase instance was reachable at VITE_PB_URL (curl to http://127.0.0.1:8090/api/health timed out) and PB_SUPERUSER_EMAIL/PB_SUPERUSER_PASSWORD were not set in the environment. Per the plan's own precondition and the executor's precondition protocol, this is never auto-approved — a human must start PocketBase and provide the superuser credentials (or explicitly accept the risk) before this task can run."

# Metrics
duration: 45min
completed: 2026-09-13
status: halted
---

# Phase 3 Plan 5: Settings Limits & Parent Names Summary

**The write half of the config seam (`upsertYearConfig`, `renameParent`, duplicate-year recovery) plus the Settings "Yearly limits" and "Parent names" sections — Tasks 1-2 complete and tested; Task 3's live PocketBase probe is blocked on an unmet precondition.**

## Performance

- **Duration:** ~45 min (Tasks 1-2; Task 3 not started)
- **Completed:** 2026-09-13
- **Tasks:** 2 of 3
- **Files modified:** 17 (7 created, 10 modified)

## Accomplishments

- Built `src/schemas/yearConfig.ts` (`LIMIT_MIN`/`LIMIT_MAX` = 0/366, one verbatim message across every failing branch) and `src/schemas/parent.ts` (trim → bound, mirrored against the `parents.display_name` migration column via a drift-guard test).
- Generalised `src/api/errors.ts`: `isDuplicateField(e, field)` replaces the single-field `isDuplicateId` internals; `isDuplicateId` is now `isDuplicateField(e, 'id')`, keeping one shape parser for both the Phase 1 duplicate-id case and the new year_configs duplicate-year case.
- Extended `src/api/config.ts` with `upsertYearConfig` (read-then-update-or-create, with a re-read-and-update recovery on a duplicate-year create rejection — the two-device first-save race) and `renameParent` (a single-field `display_name` update). No delete function was added; `src/guards/configApiSurface.test.ts` still passes unmodified.
- Extended `src/hooks/useYearConfigs.ts` and `src/hooks/useParents.ts` with `useYearConfigMutations()` and `useParentMutations()` — the standard invalidate-on-success shape from `useEntries.ts`.
- Built the Settings screen's two new sections: **Yearly limits** (its own independent `YearSwitcher`, D-16 lazy-inheritance prefill with the carried-forward note, the CONF-04 disclaimer in a fixed position, save/validation/failure states) and **Parent names** (two independently-tracked rename mutations so a partial failure reverts and reports only the failed field). The Phase 1 placeholder paragraph and the sign-out control's `Dialog` are unchanged.
- Wrote 15 rendered-flow cases in `src/routes/Settings.flows.test.tsx` covering section order, both disclaimer states, the inherited-year prefill/note, the exact save-call payload (and its year-isolation), validation, save failure, and parent-rename success/partial-failure/propagation.

## Task Commits

1. **Task 1: The write half of the config seam — schemas, duplicate-year recovery, and the mutation hooks**
   - `26b8944` (feat) — `src/schemas/yearConfig.ts`/`parent.ts`, `isDuplicateField`, `upsertYearConfig`/`renameParent`, `useYearConfigMutations`/`useParentMutations`, plus their tests
2. **Task 2: The Settings screen — Yearly limits and Parent names**
   - `ef3c800` (feat) — `src/routes/Settings.tsx`/`Settings.module.css` rewritten around the two new sections, `src/routes/Settings.flows.test.tsx`

**Task 3 (live probe) was not started — see "Blocked Task" below.** No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges.

## Files Created/Modified

- `src/schemas/yearConfig.ts` (+`.test.ts`) - `yearConfigInput`, `LIMIT_MIN`, `LIMIT_MAX`
- `src/schemas/parent.ts` (+`.test.ts`) - `parentNameInput`, `PARENT_NAME_MAX`
- `src/api/errors.ts` (+`.test.ts`) - `isDuplicateField(e, field)`; `isDuplicateId` now delegates to it
- `src/api/config.ts` (+`.test.ts`) - `upsertYearConfig`, `renameParent`
- `src/hooks/useYearConfigs.ts` - `useYearConfigMutations`
- `src/hooks/useParents.ts` - `useParentMutations`
- `src/routes/Settings.tsx` (+`.module.css`) - `YearlyLimitsSection`, `ParentNamesSection`
- `src/routes/Settings.flows.test.tsx` - 15 rendered-flow cases for both sections

## Decisions Made

- `isDuplicateId` is reimplemented as a one-line delegate to `isDuplicateField(e, 'id')` rather than kept as separate logic beside the new predicate — one shape parser, no drift risk between the two.
- `upsertYearConfig` reads the existing row first (via the already-exported `getYearConfig`) rather than always attempting a create and catching every rejection — the common case (a row already exists) becomes a single `update` call with no wasted `create` attempt; the duplicate-year recovery path exists purely for the two-device race the unique index makes possible.
- `ParentNamesSection` calls `useParentMutations()` twice (two independent `useMutation` instances, one per parent slot) instead of reusing a single mutation object for both calls — this is what makes the plan's partial-failure contract (one name saves, one doesn't, each tracked and reported independently) representable at all; a single shared mutation object can only reflect the state of its most recent `mutate` call.
- Both sections' prefill effects use a ref guard (`prefilledYearRef` / `prefilledRef`) rather than a `key`-based remount of a sub-component — this keeps each mutation object's error/success state alive across a year switch (only the year matters to `YearlyLimitsSection`; `ParentNamesSection` never remounts since parents don't have a "selected year" axis) while still re-syncing the input values exactly once per year / once on first settle.

## Deviations from Plan

None — plan executed exactly as written for Tasks 1-2. No Rule 1-4 auto-fixes were needed and no architectural questions arose.

## Blocked Task

**Task 3 (live probe against a running PocketBase) did not run — the precondition was unmet, not a deviation.**

The task's `<precondition>` reads: "A PocketBase instance is reachable at the URL in `VITE_PB_URL` (the Phase 1/2 local default is `http://127.0.0.1:8090`) and the shared-account credentials used by `scripts/verify-entries-collection.sh` are available in the environment."

At execution time:
- `curl http://127.0.0.1:8090/api/health` timed out (connection refused / unreachable) — no PocketBase instance is running in this worktree's environment.
- `PB_SUPERUSER_EMAIL` and `PB_SUPERUSER_PASSWORD` are unset.

Per the executor's precondition protocol, an unmet precondition is never auto-approved (even under an auto-advance/yolo configuration) — a missing prerequisite is not something this agent can resolve on its own. `scripts/verify-config-writes.sh` was **not** created and `deploy/README.md` was **not** updated, since writing an untested probe script (or recording findings that were never actually observed) would be worse than leaving the task visibly undone. Recorded on the cross-phase defect register:

```
gsd-tools windows append --kind unrun-verify --phase 03 --file scripts/verify-config-writes.sh \
  --description "03-05 Task 3 live probe blocked — no PocketBase reachable at VITE_PB_URL and no PB_SUPERUSER_EMAIL/PASSWORD in the environment; A4 (duplicate-year error shape) and A5 (parents display_name update rule) remain unproven live"
```
(WINDOWS.md entry id 12, phase 03, status `open`.)

**What this leaves unproven:** 03-RESEARCH Assumption A4 (the exact HTTP status + field-error code PocketBase returns for a `year_configs` unique-index violation) and Assumption A5 (that the `parents.updateRule` genuinely allows a live `display_name` change, not just what the migration source implies). `upsertYearConfig`'s duplicate-year recovery branch is unit-tested against the *assumed* shape (mirroring the already-live-proven Phase 1 duplicate-id shape, `status 400` / `data.<field>.code`), so the code path exists and is exercised, but the assumption itself is not closed live.

**To resume:** start a local PocketBase instance at the `VITE_PB_URL` this environment expects (or point `VITE_PB_URL` at one that's already running), set `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD`, then run Task 3 as written in `03-05-PLAN.md` (create `scripts/verify-config-writes.sh`, run it, record the observed A4/A5 findings in `deploy/README.md`, and correct `isDuplicateField`/its test only if the observed shape differs from what's currently assumed).

## Issues Encountered

None beyond the Task 3 blocker above.

## User Setup Required

**Task 3 requires a running PocketBase instance and superuser credentials** — see "Blocked Task" above for the exact environment variables and the resume path. No other external service configuration is required; Tasks 1-2 needed nothing beyond the existing dev toolchain.

## Next Phase Readiness

- CONF-01..04's functional behavior is fully implemented and covered by unit + integration tests (Tasks 1-2); the only open item is the live-PocketBase confirmation of the exact duplicate-year error shape and the parents update rule (Task 3).
- `requirements-completed` is intentionally left empty in this SUMMARY's frontmatter — CONF-01..04 should be marked complete only once Task 3 closes (or the risk is explicitly accepted and the plan re-summarized), since `status: halted` here means this plan is not yet finished.
- Nothing in Tasks 1-2 blocks other phase work: `upsertYearConfig`/`renameParent` are the last two functions Phase 3 needed on the config seam, and no other plan in this phase depends on Task 3's probe script.
- The Check C 320px visual boundary check (a ~100-char parent name reflowing in `QuotaCard`/`ParentSegmented`) from this plan's `<human-check>` note is still outstanding, batched to the phase's `human_verify_mode: end-of-phase` pass alongside the Check C items already carried forward from 03-02/03-03/03-04.

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-13 (Tasks 1-2 of 3; Task 3 blocked, see above)*
