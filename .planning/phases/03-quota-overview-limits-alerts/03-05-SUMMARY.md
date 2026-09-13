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
  tokens: 15100
  tasks: 3
  commits: 3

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
    - scripts/verify-config-writes.sh
  modified:
    - src/api/errors.ts
    - src/api/errors.test.ts
    - src/api/config.ts
    - src/hooks/useYearConfigs.ts
    - src/hooks/useParents.ts
    - src/routes/Settings.tsx
    - src/routes/Settings.module.css
    - deploy/README.md

key-decisions:
  - "isDuplicateId is reimplemented as isDuplicateField(e, 'id') rather than living alongside it as separate logic — one shape parser, one predicate, both callers (id and year) share it verbatim."
  - "upsertYearConfig reads the existing row via the already-exported getYearConfig(year) before deciding create vs. update, rather than attempting create-first-then-catch-always — this makes the common case (a row already exists) a single update call with no wasted create attempt, and the duplicate-year recovery path exists purely for the two-device race."
  - "ParentNamesSection calls useParentMutations() twice (two independent useMutation instances) instead of once, so 'Save names' can report a genuine partial failure — the plan's D-17/03-UI-SPEC partial-failure contract needs per-field isPending/isError, which one shared mutation object cannot provide when both calls are in flight together."
  - "Both prefill effects (Yearly limits, Parent names) use a ref rather than a `key`-based remount, so the mutation objects (and their error/success state) survive a year change without being torn down and rebuilt — only the two number/text inputs reset."
  - "The Task 3 live probe authenticates as a throwaway household `users` record, never the superuser — a superuser token bypasses PocketBase API rules entirely, so only a genuine authenticated household session actually exercises `updateRule`/`createRule`/`deleteRule` and closes A4/A5 for real."

requirements-completed: [CONF-01, CONF-02, CONF-03, CONF-04]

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
    verification:
      - kind: manual
        ref: "scripts/verify-config-writes.sh (2026-09-13 run against local PocketBase v0.40.1)"
        status: pass
    human_judgment: false

# Metrics
duration: 55min
completed: 2026-09-13
status: complete
---

# Phase 3 Plan 5: Settings Limits & Parent Names Summary

**The write half of the config seam (`upsertYearConfig`, `renameParent`, duplicate-year recovery) plus the Settings "Yearly limits" and "Parent names" sections, with both write paths proven live against a running PocketBase — all 3 tasks complete.**

## Performance

- **Duration:** ~55 min (Tasks 1-2: ~45 min; Task 3: ~10 min)
- **Completed:** 2026-09-13
- **Tasks:** 3 of 3
- **Files modified:** 19 (8 created, 11 modified)

## Accomplishments

- Built `src/schemas/yearConfig.ts` (`LIMIT_MIN`/`LIMIT_MAX` = 0/366, one verbatim message across every failing branch) and `src/schemas/parent.ts` (trim → bound, mirrored against the `parents.display_name` migration column via a drift-guard test).
- Generalised `src/api/errors.ts`: `isDuplicateField(e, field)` replaces the single-field `isDuplicateId` internals; `isDuplicateId` is now `isDuplicateField(e, 'id')`, keeping one shape parser for both the Phase 1 duplicate-id case and the new year_configs duplicate-year case.
- Extended `src/api/config.ts` with `upsertYearConfig` (read-then-update-or-create, with a re-read-and-update recovery on a duplicate-year create rejection — the two-device first-save race) and `renameParent` (a single-field `display_name` update). No delete function was added; `src/guards/configApiSurface.test.ts` still passes unmodified.
- Extended `src/hooks/useYearConfigs.ts` and `src/hooks/useParents.ts` with `useYearConfigMutations()` and `useParentMutations()` — the standard invalidate-on-success shape from `useEntries.ts`.
- Built the Settings screen's two new sections: **Yearly limits** (its own independent `YearSwitcher`, D-16 lazy-inheritance prefill with the carried-forward note, the CONF-04 disclaimer in a fixed position, save/validation/failure states) and **Parent names** (two independently-tracked rename mutations so a partial failure reverts and reports only the failed field). The Phase 1 placeholder paragraph and the sign-out control's `Dialog` are unchanged.
- Wrote 15 rendered-flow cases in `src/routes/Settings.flows.test.tsx` covering section order, both disclaimer states, the inherited-year prefill/note, the exact save-call payload (and its year-isolation), validation, save failure, and parent-rename success/partial-failure/propagation.
- Built `scripts/verify-config-writes.sh` and ran it against a local PocketBase v0.40.1 instance, authenticated as a throwaway household `users` session (not the superuser, whose token bypasses API rules entirely). It closed 03-RESEARCH.md Assumptions A4 and A5 live: a household session's `parents.display_name` update succeeds and round-trips (A5), a second `year_configs` row for an already-configured year is rejected with `HTTP 400` / `data.year.code = 'validation_not_unique'` — exactly the shape `isDuplicateField(err, 'year')` was already written against (A4, no code change needed) — and a household session's delete of a `year_configs` row is refused with `HTTP 403` (T-03-19, the withheld `deleteRule` holds live, not just statically). Findings recorded in `deploy/README.md`.

## Task Commits

1. **Task 1: The write half of the config seam — schemas, duplicate-year recovery, and the mutation hooks**
   - `26b8944` (feat) — `src/schemas/yearConfig.ts`/`parent.ts`, `isDuplicateField`, `upsertYearConfig`/`renameParent`, `useYearConfigMutations`/`useParentMutations`, plus their tests
2. **Task 2: The Settings screen — Yearly limits and Parent names**
   - `ef3c800` (feat) — `src/routes/Settings.tsx`/`Settings.module.css` rewritten around the two new sections, `src/routes/Settings.flows.test.tsx`
3. **Task 3: Live probe — confirm both write paths against a running PocketBase**
   - `d0b0563` (feat) — `scripts/verify-config-writes.sh`, `deploy/README.md` findings section

No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges.

## Files Created/Modified

- `src/schemas/yearConfig.ts` (+`.test.ts`) - `yearConfigInput`, `LIMIT_MIN`, `LIMIT_MAX`
- `src/schemas/parent.ts` (+`.test.ts`) - `parentNameInput`, `PARENT_NAME_MAX`
- `src/api/errors.ts` (+`.test.ts`) - `isDuplicateField(e, field)`; `isDuplicateId` now delegates to it
- `src/api/config.ts` (+`.test.ts`) - `upsertYearConfig`, `renameParent`
- `src/hooks/useYearConfigs.ts` - `useYearConfigMutations`
- `src/hooks/useParents.ts` - `useParentMutations`
- `src/routes/Settings.tsx` (+`.module.css`) - `YearlyLimitsSection`, `ParentNamesSection`
- `src/routes/Settings.flows.test.tsx` - 15 rendered-flow cases for both sections
- `scripts/verify-config-writes.sh` - live probe of both write paths (new)
- `deploy/README.md` - A4/A5 live findings recorded alongside the Phase 1/2 probes

## Decisions Made

- `isDuplicateId` is reimplemented as a one-line delegate to `isDuplicateField(e, 'id')` rather than kept as separate logic beside the new predicate — one shape parser, no drift risk between the two.
- `upsertYearConfig` reads the existing row first (via the already-exported `getYearConfig`) rather than always attempting a create and catching every rejection — the common case (a row already exists) becomes a single `update` call with no wasted `create` attempt; the duplicate-year recovery path exists purely for the two-device race the unique index makes possible.
- `ParentNamesSection` calls `useParentMutations()` twice (two independent `useMutation` instances, one per parent slot) instead of reusing a single mutation object for both calls — this is what makes the plan's partial-failure contract (one name saves, one doesn't, each tracked and reported independently) representable at all; a single shared mutation object can only reflect the state of its most recent `mutate` call.
- Both sections' prefill effects use a ref guard (`prefilledYearRef` / `prefilledRef`) rather than a `key`-based remount of a sub-component — this keeps each mutation object's error/success state alive across a year switch (only the year matters to `YearlyLimitsSection`; `ParentNamesSection` never remounts since parents don't have a "selected year" axis) while still re-syncing the input values exactly once per year / once on first settle.
- The Task 3 probe authenticates the two write assertions (A4, A5) and the deleteRule check as a throwaway household `users` session created via the superuser, never using the superuser token itself for the assertions — a PocketBase superuser token bypasses collection API rules entirely, so an assertion run under it would prove nothing about `updateRule`/`createRule`/`deleteRule` as the app's real (non-superuser) session actually experiences them.

## Deviations from Plan

None — plan executed exactly as written for all three tasks. No Rule 1-4 auto-fixes were needed and no architectural questions arose. Task 1-2's prior "None" note stands; Task 3 also required no correction to `isDuplicateField` — the observed duplicate-year error shape matched the assumption exactly.

## Task 3: Live Probe Findings

The previously-blocked precondition (no reachable PocketBase, no superuser credentials in the environment — see git history for the prior halted-state SUMMARY) is now satisfied in this continuation run. `scripts/verify-config-writes.sh` was created and run against a local PocketBase v0.40.1 instance at `http://127.0.0.1:8090`, authenticated as a throwaway household `users` record (mirroring `verify-entries-collection.sh`'s pattern), and all three assertions passed:

1. **A5 resolved (parents.updateRule live).** An authenticated household `PATCH` of `parents/parent000000001`'s `display_name` returned HTTP 200 and round-tripped on the follow-up `GET`; the probe restored the original value afterward. Not just inferred from migration source — a real non-privileged session exercised the rule and it held.
2. **A4 resolved (year_configs duplicate-year rejection shape).** Creating a second `year_configs` row for year 2026 (the seeded row) returned `HTTP 400` with `data.year.code = "validation_not_unique"` — the identical code family already observed for the Phase 1 duplicate-`id` case, this time on the `year` field. `isDuplicateField(err, 'year')` was already written against exactly this shape (it checks only that `status === 400` and `data.<field>` is present, not the specific code string), so **no correction to `src/api/errors.ts` was needed** — the assumption held exactly.
3. **Bonus: `year_configs.deleteRule` refusal confirmed live.** An authenticated household `DELETE` of the 2026 row returned HTTP 403, and the row was still present on a follow-up `GET`. This closes the live half of T-03-19 (the static guard test only proves no SDK delete call exists in the app; this proves the server itself refuses one).

Full findings, including the exact observed error body, are recorded in `deploy/README.md` under "config writes: parents rename + year_configs upsert (Phase 3, plan 03-05)".

`.planning/WINDOWS.md` entry 12 (`unrun-verify`, phase 03, `scripts/verify-config-writes.sh`) is closed to `fixed` alongside this SUMMARY update — the probe that entry flagged as not-yet-run has now run and passed.

## Issues Encountered

None. The probe ran cleanly on the first attempt; no retries or fixups were needed.

## User Setup Required

None remaining for this plan. Tasks 1-2 needed nothing beyond the existing dev toolchain; Task 3's PocketBase-instance-and-superuser-credentials precondition (previously the one open item) is now satisfied and the probe has run.

## Next Phase Readiness

- CONF-01..04 are fully implemented, covered by unit + integration tests (Tasks 1-2), and their two write-path assumptions are now closed live (Task 3) — the plan is complete with no open risk carried forward.
- `requirements-completed` now lists CONF-01..04 in this SUMMARY's frontmatter, since all three tasks are done and `status: complete`.
- Nothing in this plan blocks other phase work: `upsertYearConfig`/`renameParent` were the last two functions Phase 3 needed on the config seam, and no other plan in this phase depends on the probe script beyond what's now closed.
- The Check C 320px visual boundary check (a ~100-char parent name reflowing in `QuotaCard`/`ParentSegmented`) from this plan's `<human-check>` note is still outstanding, batched to the phase's `human_verify_mode: end-of-phase` pass alongside the Check C items already carried forward from 03-02/03-03/03-04.

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-13 (all 3 tasks complete)*
