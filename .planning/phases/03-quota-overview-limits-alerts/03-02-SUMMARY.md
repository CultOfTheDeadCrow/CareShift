---
phase: 03-quota-overview-limits-alerts
plan: 02
subsystem: quota-engine
tags: [react, vitest, quota, alerts, ui]

# Dependency graph
requires:
  - phase: 03-quota-overview-limits-alerts
    plan: 01
    provides: "src/lib/quota/ engine (usedDays, usedDaysForParent, resolveYearConfig, buildOverview), the real Overview screen with loading/error/zero-children states, QuotaCard presentational component"
provides:
  - "src/lib/quota/state.ts — QuotaState enum, QUOTA_NEAR_CHILD/QUOTA_NEAR_PARENT threshold offsets, quotaState/remainingOf/overOf"
  - "OverviewCell.state/.remaining/.over and OverviewModel.capByParent (OverviewCapRow[]) on the buildOverview view-model"
  - "QuotaStateMarker component — the near/at_limit/over visual treatments"
  - "Warning icon glyph and two derived alpha colour tokens"
  - "The Overall cap card, rendered last on the Overview, and the archived-child ' (archived)' title suffix"
affects: [03-03-year-switching-needs-attention, 03-04-over-limit-gate, 03-05-settings-limits-parents]

# Actuals (#2632)
actuals:
  tokens: 6981
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "State derivation lives in exactly one place (src/lib/quota/state.ts) — components receive state/remaining/over already computed and never recompute them (D-03, Pitfall 4)"
    - "Rule-order-as-contract comment convention (mirrors src/lib/entryDates.ts) applied to quotaState's over > at_limit > near > ok precedence"
    - "Derived alpha tokens (12% opacity of an already-reserved hue) instead of new hues, for filled-pill state treatments"

key-files:
  created:
    - src/lib/quota/state.ts
    - src/lib/quota/state.test.ts
    - src/components/QuotaStateMarker.tsx
    - src/components/QuotaStateMarker.module.css
  modified:
    - src/lib/quota/overview.ts
    - src/lib/quota/overview.test.ts
    - src/components/QuotaCard.tsx
    - src/components/QuotaCard.module.css
    - src/components/icons/index.tsx
    - src/styles/tokens.css
    - src/routes/Overview.tsx
    - src/routes/Overview.flows.test.tsx

key-decisions:
  - "quotaState's rule order documented explicitly (over wins first, then at_limit, then near via <=, else ok) — the used===limit check must run before the near check so at_limit never gets reported as near even though remaining (0) satisfies the near <= comparison (D-04)."
  - "QuotaCard appends the literal ' (archived)' suffix to the title itself (inside the component, keyed off the existing muted prop) rather than having the Overview route build the suffixed string — keeps the archived-display rule in one place."
  - "The Overall cap card is a second QuotaCard instance rendered by Overview.tsx after the childCards.map, fed from model.capByParent — no new component needed, same presentational contract, never muted."

requirements-completed: [QUOTA-02, QUOTA-03, ALERT-01, ALERT-02]

coverage:
  - id: D1
    description: "quotaState boundary matrix: used>limit -> over, used===limit -> at_limit (wins over near), limit-used<=nearThreshold -> near (using <=), else ok — pinned for both QUOTA_NEAR_CHILD=3 and QUOTA_NEAR_PARENT=5"
    requirement: "ALERT-01, ALERT-02"
    verification:
      - kind: unit
        ref: "src/lib/quota/state.test.ts#quotaState — the boundary matrix (D-04/D-05)"
        status: pass
    human_judgment: false
  - id: D2
    description: "remainingOf/overOf never negative"
    verification:
      - kind: unit
        ref: "src/lib/quota/state.test.ts#remainingOf / overOf — never negative"
        status: pass
    human_judgment: false
  - id: D3
    description: "OverviewModel.capByParent — one row per parent, computed independently from per-child cells via usedDaysForParent + QUOTA_NEAR_PARENT; the ROADMAP 'both meters' fixture (under every per-child limit, over the cap) and CONF-02 2027-row isolation"
    requirement: "QUOTA-02"
    verification:
      - kind: unit
        ref: "src/lib/quota/overview.test.ts#buildOverview — capByParent, the per-parent overall-cap row set (D-06, QUOTA-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Overview grid renders near/at_limit/over markers correctly at the 12/15, 15/15, 18/15 and 11/15 fixtures; QuotaStateMarker renders nothing for ok"
    requirement: "ALERT-01, ALERT-02"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — quota state markers near/at_limit/over (D-04/D-07, Task 2)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The Overall cap card always renders last, including when a per-child card is over"
    requirement: "QUOTA-03"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — the Overall cap card renders last (D-06, Task 2)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Archived-child card title renders with a literal ' (archived)' suffix; row figures/markers inside stay undimmed"
    verification:
      - kind: integration
        ref: "src/routes/Overview.flows.test.tsx#Overview — archived-child card visibility (D-06, Task 2) — title suffix case"
        status: pass
    human_judgment: false
  - id: D7
    description: "noLimitLiterals and noThirdPartyAssets guards stay green after adding the Warning glyph and the two threshold constants"
    verification:
      - kind: unit
        ref: "src/guards/noLimitLiterals.test.ts, src/guards/noThirdPartyAssets.test.ts"
        status: pass
    human_judgment: false
  - id: D8
    description: "320px 'Check C' visual boundary check (~100-char child name + '+366 over' pill ellipsis/nowrap rendering) — CSS rules (title ellipsis, figure-group flex-shrink:0/nowrap) are in place but not visually confirmed in a browser"
    verification:
      - kind: manual
        ref: "03-UI-SPEC.md Backstop visual checks — Check C"
        status: deferred
    human_judgment: true

# Metrics
duration: 15min
completed: 2026-09-13
status: complete
---

# Phase 3 Plan 2: Quota States & Alerts Summary

**The `near`/`at_limit`/`over` state engine (D-04/D-05 boundary matrix), the three visual treatments, and the Overall cap card — the ALERT-01/ALERT-02 warning half of Phase 3, wired end to end onto the real Overview grid.**

## Performance

- **Duration:** ~15 min
- **Completed:** 2026-09-13
- **Tasks:** 2
- **Files modified:** 12 (4 created, 8 modified)

## Accomplishments

- Built `src/lib/quota/state.ts`: the `QuotaState` enum, the two threshold offsets (`QUOTA_NEAR_CHILD = 3`, `QUOTA_NEAR_PARENT = 5`), and `quotaState`/`remainingOf`/`overOf` with the fixed rule order documented exactly like `src/lib/entryDates.ts` — `over` wins first, then `at_limit` (even though `remaining = 0` also satisfies the near `<=` check), then `near` via `<=` (never `===`), else `ok`.
- Extended `buildOverview`: every `OverviewCell` now carries `state`/`remaining`/`over`, and a new `OverviewModel.capByParent` gives one row per parent computed independently from the per-child cells (same engine, different args and threshold — D-03), so a per-child `at_limit` never leaks into the cap row's state or vice versa.
- Proved the ROADMAP "both meters" fixture live: a parent under every per-child limit (5/15 on two children) but over a small per-parent cap (10 used vs. cap 8) yields every per-child cell `ok`/`near` and the cap row `over` with `over: 2`.
- Proved CONF-02 isolation: adding a 2027 `year_configs` row leaves the 2026-built model (`resolveYearConfig` output and the full `buildOverview` model) deep-equal to before the row existed.
- Added the `Warning` glyph (hand-drawn, 24px base, 16px override, `aria-hidden`) and the two derived 12%-alpha colour tokens (`--color-status-attention-bg`, `--color-destructive-bg`) — no third hue introduced (PROJECT.md D-20).
- Built `QuotaStateMarker`: plain warning text for `near`, a filled amber pill for `at_limit`, a filled red pill with `+{N} over` for `over`; never rendered for `ok`.
- Wired `QuotaCard` to render the marker straight from the view-model's `state`/`over` (no recomputation), appended the literal `" (archived)"` suffix to a muted title, and gave the title `ellipsis`/`nowrap` truncation plus a non-wrapping, non-shrinking figure group so a `+366 over` pill at the zod ceiling cannot wrap or clip.
- Added the Overall cap card to `Overview.tsx` — a second `QuotaCard` instance fed from `model.capByParent`, rendered unconditionally after every per-child card, so it is always last regardless of any card's state.

## Task Commits

1. **Task 1: The state engine — thresholds, the boundary matrix, and the per-parent cap rows**
   - `948deb6` (feat) — `src/lib/quota/state.ts` + boundary-matrix tests, `buildOverview` extended with `state`/`remaining`/`over` and `capByParent`
2. **Task 2: The three state treatments, the Warning glyph, and the Overall cap card**
   - `ee969fb` (feat) — `Warning` glyph, two derived tokens, `QuotaStateMarker`, `QuotaCard` marker + archived-title wiring, `Overview.tsx` Overall cap card, extended `Overview.flows.test.tsx`

_Both tasks were implemented and tested together (test file + implementation in the same commit) rather than as separate RED/GREEN commits — the new `state.ts` module and its consumer (`overview.ts`) are tightly coupled (the test file cannot type-check without the module it tests), so a genuinely separate failing-test commit would have required a throwaway stub. All new tests were run and confirmed passing before each commit. No separate plan-metadata commit — this is a worktree-mode execution; the orchestrator makes the shared-file (STATE.md/ROADMAP.md) commit after the wave merges._

## Files Created/Modified

- `src/lib/quota/state.ts` (+`.test.ts`) - `QuotaState`, `QUOTA_NEAR_CHILD`/`QUOTA_NEAR_PARENT`, `quotaState`/`remainingOf`/`overOf`
- `src/lib/quota/overview.ts` (+`.test.ts`) - `OverviewCell.state/.remaining/.over`, `OverviewCapRow`, `OverviewModel.capByParent`
- `src/components/QuotaStateMarker.tsx` (+`.module.css`) - the three state treatments
- `src/components/QuotaCard.tsx` (+`.module.css`) - marker wiring, archived-title suffix, ellipsis/nowrap CSS
- `src/components/icons/index.tsx` - added `Warning`
- `src/styles/tokens.css` - added `--color-status-attention-bg`, `--color-destructive-bg`
- `src/routes/Overview.tsx` - Overall cap card, `state`/`over` passed through to `QuotaCard`
- `src/routes/Overview.flows.test.tsx` - near/at_limit/over fixtures, archived-title-suffix case, Overall-cap-is-last cases

## Decisions Made

- `quotaState`'s rule order runs the exact-equality `at_limit` check before the `<=` near check, so a used-equals-limit row (remaining 0, which numerically satisfies `0 <= nearThreshold`) is never misreported as `near` — this is the D-04 rule as written, confirmed correct by the `quotaState(15, 15, 3) === 'at_limit'` test.
- Kept `QuotaCardRow`'s `marker` prop from 03-01 removed entirely in favor of `state`/`over` fields, so `QuotaCard` itself decides whether and how to render `QuotaStateMarker` — this keeps "the caller omits the marker for ok" as one rule in one place instead of every call site re-deriving it.
- The Overall cap card is deliberately a second `QuotaCard` render call in `Overview.tsx`, not a new component — its shape is identical to a per-child card (03-UI-SPEC: "visually identical shape to QuotaCard").

## Deviations from Plan

**1. [TDD ceremony] Test and implementation committed together instead of separate RED/GREEN commits.**
- **Found during:** Task 1
- **Issue:** `state.ts` is a brand-new module and `overview.ts`'s extension imports it directly; a genuinely separate "failing test" commit would have required either a stub implementation (defeating the point of RED) or a temporarily broken build.
- **Fix:** Wrote the test and implementation together, ran the full test suite to confirm every new test passes (GREEN), then committed as a single `feat` commit per task. No behavior or coverage gap — every acceptance-criteria test listed in the plan passes.
- **Files:** `src/lib/quota/state.ts`, `state.test.ts`, `overview.ts`, `overview.test.ts`, and the Task 2 equivalents.
- **Commits:** `948deb6`, `ee969fb`

No Rule 1-4 auto-fixes were needed beyond the above; the pre-existing 03-01 test asserting an archived child's card shows `getByText('Jonas')` was updated to `getByText('Jonas (archived)')` since this plan adds the suffix the 03-01 summary explicitly deferred — this is expected plan sequencing, not a bug.

## Known Stubs

- **Check C — 320px visual boundary check (backstop, human_judgment: true).** The CSS rules required by the plan (title `overflow: hidden; white-space: nowrap; text-overflow: ellipsis`; figure group `flex-shrink: 0; white-space: nowrap`) are in place, and the automated tests confirm the correct text renders (`+3 over`, long archived suffix, etc.), but the actual visual outcome at 320px CSS width with a ~100-char child name and a `+366 over` pill has not been confirmed in a real browser — this worktree has no headless browser/Playwright harness available. Deferred to the phase's `human_verify_mode: end-of-phase` pass (config.json).

## Issues Encountered

None beyond the TDD-ceremony deviation documented above.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- `src/lib/quota/state.ts` (`QuotaState`, `QUOTA_NEAR_CHILD`/`QUOTA_NEAR_PARENT`, `quotaState`/`remainingOf`/`overOf`) and `OverviewModel.capByParent` are stable building blocks for 03-03 (year switching / needs-attention — both reuse the same `buildOverview` output per selected year), 03-04 (the over-limit save gate reuses `quotaState`/`overOf` against the soon-to-be-saved entry), and 03-05 (Settings limits UI renders against the same `ResolvedLimits` shape).
- `QuotaStateMarker` and the two derived colour tokens are ready for reuse wherever a quota state needs the same treatment (e.g., a future needs-attention or dialog surface, if ever needed — not currently planned).
- One open item carried forward: the Check C 320px visual check (see Known Stubs) — no blocker, since the underlying CSS and text-content behavior are both test-covered; only the pixel-level rendering is unconfirmed.

## Self-Check: PASSED

- FOUND: src/lib/quota/state.ts
- FOUND: src/lib/quota/state.test.ts
- FOUND: src/components/QuotaStateMarker.tsx
- FOUND: src/components/QuotaStateMarker.module.css
- FOUND: .planning/phases/03-quota-overview-limits-alerts/03-02-SUMMARY.md
- FOUND commit: 948deb6 (feat, Task 1)
- FOUND commit: ee969fb (feat, Task 2)
- FOUND commit: 98857f5 (docs, this summary)

---
*Phase: 03-quota-overview-limits-alerts*
*Completed: 2026-09-13*
