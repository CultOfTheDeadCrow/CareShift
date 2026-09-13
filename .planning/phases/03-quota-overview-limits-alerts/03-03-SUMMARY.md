---
phase: 03-quota-overview-limits-alerts
plan: 03
subsystem: quota-engine
tags: [react, vitest, quota, year-switching, alerts, ui]

# Dependency graph
requires:
  - phase: 03-quota-overview-limits-alerts
    plan: 02
    provides: "src/lib/quota/ engine with state/remaining/over on OverviewCell, OverviewModel.capByParent, QuotaCard/QuotaStateMarker components, the real Overview grid"
provides:
  - "src/lib/quota/yearOptions.ts — overviewYearOptions, the D-09 descending union of episode years, config years and the current year"
  - "src/lib/quota/overview.ts — needsAttention derivation and OverviewModel.attention"
  - "YearSwitcher component — shared prev/next year control (also consumed by Settings in 03-05)"
  - "NeedsAttentionList component — the Overview's paperwork-gap sub-section"
  - "Overview.tsx now holds a selected-year local state that drives every downstream derivation, and renders the D-16 inherited-limits note"
affects: [03-04-over-limit-gate, 03-05-settings-limits-parents]

# Actuals (#2632)
actuals:
  tokens: 8556
  tasks: 2
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "overviewYearOptions extends the src/lib/historyFilter.ts:yearOptions idiom (string-comparator descending sort) with a second source (year_configs rows)"
    - "needsAttention derives its status vocabulary from src/lib/entryStatus.ts's statusTone() grouping rather than re-listing string literals — a 4th status stays a one-file change"
    - "YearSwitcher holds no state of its own — the caller (Overview or, later, Settings) owns the selected year, so the two mount points never share selection"
    - "Overview's selected-year useState defaults to todayYmd().slice(0,4) on every mount, with no persistence — 1 January is a non-event (Pitfall 6)"

key-files:
  created:
    - src/lib/quota/yearOptions.ts
    - src/lib/quota/yearOptions.test.ts
    - src/components/YearSwitcher.tsx
    - src/components/YearSwitcher.module.css
    - src/components/NeedsAttentionList.tsx
    - src/components/NeedsAttentionList.module.css
  modified:
    - src/lib/quota/overview.ts
    - src/lib/quota/overview.test.ts
    - src/routes/Overview.tsx
    - src/routes/Overview.module.css
    - src/routes/Overview.flows.test.tsx

key-decisions:
  - "needsAttention's pending-note/not-submitted values and labels are resolved via NOTE_OPTIONS.find(statusTone === 'attention') / SUBMISSION_OPTIONS.find(statusTone === 'attention') rather than importing the raw 'pending'/'not_submitted' string literals — the value AND its badge label both come from entryStatus.ts's own attention-tone grouping, so a status enum change is a one-file edit."
  - "YearSwitcher's availableYears is always keyed off today's real calendar year (todayYmd), never the currently-viewed selectedYear — switching years never changes what years are switchable (D-09's union rule is otherwise-stable)."
  - "The inherited-limits note is rendered directly in Overview.tsx (not a sub-component) since it is a single conditional paragraph with one inline Link — no separate component pulls its weight yet; 03-05 will decide if Settings needs the same treatment factored out."
  - "The needs-attention 'entry dropped from the store' test uses an unmount+remount of the Overview tree (each with its own QueryClient) rather than forcing a live refetch on a still-mounted tree — this is a pragmatic test-harness choice, not a statement about the production refetch mechanism (useEntries already refetches on window focus and on mount, which is the real cross-device sync path)."

patterns-established:
  - "Every screen-level year-scoped view now flows through one local selectedYear -> resolveYearConfig -> buildOverview pipeline; no code re-derives the year filter independently (D-10)."

requirements-completed: [QUOTA-05, QUOTA-06, CONF-03, ALERT-03, ALERT-04]

coverage:
  - id: D1
    description: "overviewYearOptions: empty input returns [currentYear]; descending union of episode years, config years and currentYear; de-duplicated; every element a four-character year string"
    requirement: "QUOTA-05"
    verification:
      - kind: unit
        ref: "src/lib/quota/yearOptions.test.ts#overviewYearOptions — the descending union of episode years, config years and the current year (D-09)"
        status: pass
    human_judgment: false
  - id: D2
    description: "needsAttention: includes pending-note/not-submitted/both, excludes not_needed+received+submitted+reimbursed, excludes out-of-year entries, sorts ascending by startDate with an id tiebreaker, resolves an unknown child to a placeholder instead of throwing, and is deterministic across repeated calls"
    requirement: "ALERT-03, ALERT-04"
    verification:
      - kind: unit
        ref: "src/lib/quota/overview.test.ts#needsAttention — the paperwork-gap derivation (D-12/D-13, ALERT-03/04)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Switching the displayed year via YearSwitcher re-derives the grid, the state markers and the needs-attention list from one buildOverview call; a prior year's figures are unaffected by the current year's episodes; the switcher disables at either end of availableYears"
    requirement: "QUOTA-05"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the year switcher re-derives the whole screen (QUOTA-05, D-10)"
        status: pass
    human_judgment: false
  - id: D4
    description: "On 1 January the Overview defaults to the new year with every figure at 0/{limit}; the prior year stays selectable with its original figures intact — no reset step, no data loss"
    requirement: "QUOTA-06"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the new-year rollover is a non-event (QUOTA-06, D-10, Pitfall 6)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The needs-attention row renders child + date range + gap reason(s), navigates to /log?id=… on tap, shows the empty-state line when nothing is outstanding, and clears a row on the next render once the underlying entry is gone — no dismissal interaction"
    requirement: "ALERT-03, ALERT-04"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — needs-attention list (ALERT-03/04)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Viewing a year with no year_configs row shows the inherited-limits note naming the source year and linking to Settings, and issues no config write (create/update never called)"
    requirement: "CONF-03"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the inherited-year limits note (CONF-03, D-16, T-03-10)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Screen renders in the contracted top-to-bottom order: title, Log sick day CTA, year switcher, grid, Needs attention heading"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — screen order: title, CTA, year switcher, grid, needs attention (Task 2)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Check C — 320px narrow-width boundary rendering (a ~100-char child name in a needs-attention row truncating with ellipsis, gap text rendering in full, no horizontal scroll)"
    verification:
      - kind: manual
        ref: "03-UI-SPEC.md Backstop visual checks — Check C, part 2"
        status: deferred
    human_judgment: true

# Metrics
duration: 25min
completed: 2026-09-13
status: complete
---

# Phase 3 Plan 3: Year Switching & Needs Attention Summary

**The year switcher (QUOTA-05/06, Pitfall 6) and the needs-attention paperwork-gap list (ALERT-03/04) — every section of the Overview now follows one selected year, and viewing an unconfigured year never writes (D-16/T-03-10).**

## Performance

- **Duration:** ~25 min
- **Completed:** 2026-09-13
- **Tasks:** 2
- **Files modified:** 11 (6 created, 5 modified)

## Accomplishments

- Built `overviewYearOptions` (`src/lib/quota/yearOptions.ts`): the D-09 descending union of every episode's start-date year, every `year_configs` row's year, and the current year — extending the existing `src/lib/historyFilter.ts:yearOptions` string-comparator idiom rather than forking it.
- Extended `buildOverview` with `needsAttention` (`src/lib/quota/overview.ts`): the paperwork-gap derivation that sources its "pending note" / "not submitted" values and labels straight from `src/lib/entryStatus.ts`'s own `statusTone()` attention grouping — never a re-listed string literal — and added `OverviewModel.attention`.
- Built `YearSwitcher`: a stateless prev/next control that steps through the caller's `availableYears` list (never an unconstrained ±1), disabling at either end, with the enabled/disabled icon colour treatment from 03-UI-SPEC.
- Built `NeedsAttentionList`: purely derived rows from `model.attention`, each linking to `/log?id=…`, with the "Nothing needs attention." sub-section empty state and the standard `ListRow` divider treatment for populated rows.
- Rewired `Overview.tsx` around a local `selectedYear` state (defaulting to `todayYmd().slice(0,4)` on every mount, never persisted) that feeds `resolveYearConfig` and `buildOverview` together — the grid, the state markers and the attention list are now one derivation of one year (D-10). Added the D-16 inherited-limits note ("Showing {sourceYear}'s limits — set {year}'s in Settings") above the grid when the viewed year has no `year_configs` row of its own.
- Proved the ROADMAP's 1-January fixture live under fake timers: at `2027-01-01T09:00:00`, the switcher defaults to 2027, every card reads `0 / 15`, and stepping back to 2026 restores its original figures untouched.
- Proved T-03-10 (the two-device write-race mitigation) live: viewing an unconfigured year calls `listYearConfigs` but never `upsertYearConfig`/`renameParent`.

## Task Commits

1. **Task 1: Year options and the needs-attention derivation**
   - `6b9e50d` (feat) — `overviewYearOptions`, `needsAttention`, `OverviewModel.attention`, plus their unit tests
2. **Task 2: The year switcher, the needs-attention section, and an Overview that follows the selected year**
   - `27609c1` (feat) — `YearSwitcher`, `NeedsAttentionList`, `Overview.tsx` rewired around `selectedYear`, extended `Overview.flows.test.tsx`

Both tasks' tests were written and run green before their commit (RED/GREEN folded into a single commit per task, since each task's new module and its consumer are introduced together — mirroring the 03-02 precedent). No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges.

## Files Created/Modified

- `src/lib/quota/yearOptions.ts` (+`.test.ts`) - `overviewYearOptions` — the D-09 year-union
- `src/lib/quota/overview.ts` (+`.test.ts`) - `AttentionRow`, `needsAttention`, `OverviewModel.attention`
- `src/components/YearSwitcher.tsx` (+`.module.css`) - the shared prev/next year control
- `src/components/NeedsAttentionList.tsx` (+`.module.css`) - the Overview's paperwork-gap sub-section
- `src/routes/Overview.tsx` (+`.module.css`) - selected-year state, year switcher, inherited-limits note, needs-attention section
- `src/routes/Overview.flows.test.tsx` - year-switching, 1-January rollover, needs-attention navigation/empty/removal, inherited-note flows

## Decisions Made

- `needsAttention`'s status matching derives both the comparison value and the display label from `NOTE_OPTIONS.find((o) => statusTone(o.value) === 'attention')` / `SUBMISSION_OPTIONS.find(...)` in `entryStatus.ts`, rather than importing the raw `'pending'`/`'not_submitted'` literals — this is a stronger reading of the plan's "source both values and their display strings from entryStatus.ts" instruction than a simple string import would give, since it ties the filter's *behaviour* (not just its copy) to the single existing attention-tone classification.
- `YearSwitcher`'s `availableYears` prop is always computed from `overviewYearOptions(entries, configs, currentYear)` where `currentYear` is `todayYmd()`'s year, not `selectedYear` — so switching years never shrinks or grows the switchable range.
- The inherited-limits note is inline JSX in `Overview.tsx`, not a new component — it's a single conditional paragraph with one link; 03-05 (Settings) will decide independently whether it needs the same treatment.

## Deviations from Plan

None — plan executed exactly as written. No Rule 1-4 auto-fixes were needed; no architectural questions arose.

## Known Stubs

- **Check C — 320px needs-attention long-name visual check (backstop, human_judgment: true).** The `ListRow` primary-text ellipsis and `ListRow` secondary-text wrap behaviour this row reuses are unchanged from Phase 1/2 (no new CSS truncation rule was needed — `NeedsAttentionList` adds no title/pill CSS of its own beyond what `ListRow` already provides), but the actual visual outcome at 320px with a ~100-char child name has not been confirmed in a real browser — this worktree has no headless browser/Playwright harness available. Deferred to the phase's `human_verify_mode: end-of-phase` pass (config.json), same disposition as the 03-02 Check C item.

## Issues Encountered

- The 1-January fake-timer test initially failed because `screen.getByText('Mila')` ran before the Overview's four queries had resolved (the grid was still showing its loading skeleton) — `screen.findByText('2027')` resolves immediately since the year switcher renders synchronously ahead of the data, but the grid does not. Fixed by awaiting `screen.findByText('Mila')` instead of a synchronous `getByText`, giving the mocked queries time to resolve. Test-only fix, folded into the same commit before it was made.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- `overviewYearOptions` and the `YearSwitcher` component are ready for 03-05 to mount a second instance inside Settings' "Yearly limits" section, independently of the Overview's own selection (03-UI-SPEC: the two mount points never share state).
- `OverviewModel.attention` and `needsAttention` are stable — no further plan in this phase touches them; 03-04 (the over-limit save gate) reuses `quotaState`/`overOf` against a soon-to-be-saved entry, not the attention list.
- The mocked `upsertYearConfig`/`renameParent` functions added to this test file's `../api/config` mock are placeholders for 03-05's real write API — they do not exist in `src/api/config.ts` yet (out of this plan's `files_modified` scope) and 03-05 will add them for real next to `listYearConfigs`/`getYearConfig`/`listParents`.
- One open item carried forward: the Check C 320px visual check (see Known Stubs) — no blocker, since the underlying rendering behavior is inherited from already-tested `ListRow`/`QuotaCard` CSS; only the pixel-level rendering with an extreme fixture is unconfirmed.

## Self-Check: PASSED

- FOUND: src/lib/quota/yearOptions.ts
- FOUND: src/lib/quota/yearOptions.test.ts
- FOUND: src/components/YearSwitcher.tsx
- FOUND: src/components/YearSwitcher.module.css
- FOUND: src/components/NeedsAttentionList.tsx
- FOUND: src/components/NeedsAttentionList.module.css
- FOUND: .planning/phases/03-quota-overview-limits-alerts/03-03-SUMMARY.md
- FOUND commit: 6b9e50d (feat, Task 1)
- FOUND commit: 27609c1 (feat, Task 2)

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-13*
