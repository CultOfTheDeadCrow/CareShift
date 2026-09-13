---
phase: 04-home-screen-app-offline-viewing-year-summary
plan: 04
subsystem: ui
tags: [year-summary, print, web-share, react-router, react, vitest]

requires:
  - phase: 04-01
    provides: "PWA packaging (vite-plugin-pwa), OfflineBanner, useOnlineStatus, cache persistence"
  - phase: 04-02
    provides: "InstallPrompt, Toast, Settings' Install app section, Share/Close icon glyphs"
  - phase: 04-03
    provides: "OFFLINE_GATE_COPY, offline mutation gate pattern, Settings screen as extended by 04-01/04-02"
provides:
  - "src/lib/yearSummary.ts — buildYearSummary/yearSummaryText, the pure per-child grouping and plain-text rendering EXP-01/EXP-02 are built on"
  - "The /summary route — a print-styled year-summary screen with Print/Save-as-PDF and a Share-with-clipboard-fallback action"
  - "Settings' 'Year summary' section — the only way into /summary, completing the five-section Settings layout"
  - "A data-role=\"app-banner\" print hook on OfflineBanner/InstallPrompt so a printed/shared summary never carries app-shell chrome"
affects: []

actuals:
  tokens: 11700
  tasks: 3
  commits: 6

tech-stack:
  added: []
  patterns:
    - "buildYearSummary/yearSummaryText: pure lib fn + co-located test, no React import — the historyFilter.ts contract, extended with a stable ascending-entryId secondary sort key for same-start-date rows"
    - "YearSummary.tsx composes useEntries/useChildren/useParents with the exact loading/failed/retryAll shape Overview.tsx established, minus the loading skeleton (04-UI-SPEC dismisses it for this read-cache-only screen)"
    - "Print-only cross-component hook: a plain data-role=\"app-banner\" attribute on OfflineBanner/InstallPrompt's root elements, reached from YearSummary.module.css via :global() — avoids reaching into another component's hashed CSS-module class names"
    - "userEvent.setup() attaches its own navigator.clipboard stub for .copy()/.paste() — tests that need to spy on clipboard.writeText must call setup() FIRST, then patch the stub's writeText, not replace navigator.clipboard before setup()"

key-files:
  created:
    - src/lib/yearSummary.ts
    - src/lib/yearSummary.test.ts
    - src/routes/YearSummary.tsx
    - src/routes/YearSummary.module.css
    - src/routes/YearSummary.flows.test.tsx
  modified:
    - src/App.tsx
    - src/routes/Settings.tsx
    - src/routes/Settings.flows.test.tsx
    - src/components/OfflineBanner.tsx
    - src/components/InstallPrompt.tsx

key-decisions:
  - "Added a data-role=\"app-banner\" attribute to OfflineBanner.tsx and InstallPrompt.tsx (neither in the plan's file list) so YearSummary.module.css's @media print block can hide them via a global attribute selector — their DOM ownership lives in those files, not YearSummary.tsx, mirroring 04-03's precedent of extending files outside the plan's list when the described behavior's real owner is elsewhere."
  - "Scoped four pre-existing YearSwitcher queries in Settings.flows.test.tsx (yearlyLimitsSection()/yearSummarySection() helpers) — adding the Year summary section's own YearSwitcher made an unscoped getByRole('button', { name: 'Next year' }) ambiguous across two switchers."
  - "Same-start-date row ordering is pinned to ascending entryId (per the plan's flagged assumption) — stable, already unique, needs no new data."

patterns-established:
  - "A print-only DOM hook (data-role=\"app-banner\") is the established way for a screen's print stylesheet to hide app-shell chrome mounted elsewhere in the tree, without coupling to another component's CSS-module class names."

requirements-completed: [EXP-01, EXP-02]

coverage:
  - id: D1
    description: "buildYearSummary groups a year's episodes per child (child-list order, zero-entry children omitted), with correct day counts, status labels (with a raw-value fallback), deterministic startDate/entryId ordering, 1 Jan/31 Dec boundary inclusion, and never reads or leaks the comment field; yearSummaryText renders the same as plain text with no markup"
    requirement: "EXP-01"
    verification:
      - kind: unit
        ref: "src/lib/yearSummary.test.ts (20 cases, run under both npm test and npm run test:tz)"
        status: pass
    human_judgment: false
  - id: D2
    description: "/summary renders one table per child (Dates/Days/Parent/Doctor's note/Submission, plain text never StatusBadge), a totals row, the empty/error states, Print calling window.print() once, and all three Share paths (available, AbortError-cancelled, unavailable-with-clipboard-and-toast)"
    requirement: "EXP-02"
    verification:
      - kind: unit
        ref: "src/routes/YearSummary.flows.test.tsx (9 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Settings' Year summary section renders the heading/body/switcher/button before any query settles, navigates to /summary?year={year}, keeps its year selection independent of Yearly limits, sits in the locked section order, and stays enabled offline"
    requirement: "EXP-01"
    verification:
      - kind: unit
        ref: "src/routes/Settings.flows.test.tsx#Settings — Year summary section (EXP-01, Task 3) (6 cases)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Full suite (485/485) and the America/Los_Angeles timezone pass both green; build, lint, typecheck, and all three phase guards (pwaManifest, noThirdPartyAssets, offlineMutationGate) pass against the final build; package.json gained no dependency"
    verification:
      - kind: unit
        ref: "npm test; npm run test:tz; npm run build; npm run lint; npx tsc -b; npm test -- src/guards/pwaManifest.test.ts src/guards/noThirdPartyAssets.test.ts src/guards/offlineMutationGate.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "EXP-02 real-device check: from the home-screen icon (not a Safari tab) on a real iPhone, Print / Save as PDF produces a usable preview/PDF and Share reaches the native sheet with the summary text; Check D part 3 (a ~100-char name wraps on screen and in the printed A4 layout); the double-tap/cancel-mid-flow concurrency backstop leaves no control stuck"
    verification: []
    human_judgment: true
    rationale: "Inherently manual — iOS standalone print/share reliability (04-RESEARCH Pitfall 4, MEDIUM-LOW confidence) has no jsdom equivalent and requires a physical iPhone opened from its home-screen icon; deferred to the end-of-phase real-device review per human_verify_mode: end-of-phase."
  - id: D6
    description: "Task 3 real-device check: from Settings, pick a past year, tap View summary, and cross-check a handful of rows (including both paperwork statuses) against what History shows for the same year"
    verification: []
    human_judgment: true
    rationale: "Cross-screen data-fidelity spot check by eye — no automated oracle beyond the unit tests already covering buildYearSummary's correctness; scheduled for the end-of-phase real-device review."

duration: ~45min
completed: 2026-09-13
status: complete
---

# Phase 4 Plan 4: Year Summary Export Summary

**A pure `buildYearSummary`/`yearSummaryText` module feeds a new `/summary` print-and-share screen (window.print() primary, navigator.share()-then-clipboard fallback, zero new dependencies), reached only from a new Settings "Year summary" section.**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-09-13T14:15:00Z (approx.)
- **Completed:** 2026-09-13T14:30:30Z (approx.)
- **Tasks:** 3
- **Files modified:** 10

## Accomplishments
- `src/lib/yearSummary.ts` groups a year's episodes per child with correct day counts, reused status badge labels, deterministic ordering (startDate then entryId), 1 Jan/31 Dec boundary handling, and a hard guarantee that the free-text `comment` field never appears in its output — proven under both the host timezone and `America/Los_Angeles`.
- The `/summary` screen renders one table per child (Dates/Days/Parent/Doctor's note/Submission, always plain text so a printed page stays legible in black and white), a totals row, and the load-failure/empty states matching Overview's established shape — with `Print / Save as PDF` calling `window.print()` and `Share` trying `navigator.share()` before falling back to `navigator.clipboard.writeText()` with a toast, never sending a `files` payload (iOS Safari rejects any file payload unconditionally).
- Settings gained a fifth "Year summary" section — its own independent year switcher, a "View summary" button navigating to `/summary?year={year}`, rendering immediately before any query settles, and staying enabled offline since it is pure navigation.
- `@media print` hides the action row and, via a new `data-role="app-banner"` hook on `OfflineBanner`/`InstallPrompt` and `BottomNav`'s own landmark, every piece of app-shell chrome outside the summary itself; `@page` fixes A4 portrait with a 16mm margin.
- Full suite (485/485), the `America/Los_Angeles` pass, build, lint, typecheck, and all three phase guards (`pwaManifest`, `noThirdPartyAssets`, `offlineMutationGate`) are green against the final build. Zero new dependencies added across the whole plan.

## Task Commits

Each task followed RED → GREEN (TDD):

1. **Task 1: buildYearSummary and yearSummaryText**
   - `bb81270` test(04-04): add failing test for buildYearSummary/yearSummaryText (EXP-01)
   - `3c8f3b2` feat(04-04): buildYearSummary and yearSummaryText (EXP-01)
2. **Task 2: The /summary screen — print-styled tables, window.print(), and the share/clipboard fallback**
   - `6468873` test(04-04): add failing test for the /summary Year Summary screen (EXP-02)
   - `293504d` feat(04-04): the /summary screen — print, share and clipboard fallback (EXP-02)
3. **Task 3: Settings "Year summary" section — the way in**
   - `921634c` test(04-04): add failing test for the Settings "Year summary" section (EXP-01)
   - `d2a1fab` feat(04-04): Settings "Year summary" section — the way in (EXP-01)

**Plan metadata commit:** pending (this SUMMARY.md's own commit, made by the caller per worktree protocol)

## Files Created/Modified
- `src/lib/yearSummary.ts` + `.test.ts` - the pure per-child grouping and plain-text rendering module
- `src/routes/YearSummary.tsx` + `.module.css` + `.flows.test.tsx` - the `/summary` route: populated/empty/error states, Print/Share actions, print stylesheet
- `src/App.tsx` - registers the `/summary` route inside `RequireSession`, after `/settings`
- `src/routes/Settings.tsx` + `.flows.test.tsx` - the new `YearSummarySection`, mounted after Install app and before Sign out
- `src/components/OfflineBanner.tsx`, `src/components/InstallPrompt.tsx` - new `data-role="app-banner"` attribute, the print-hide hook YearSummary's stylesheet targets

## Decisions Made
- `data-role="app-banner"` added to `OfflineBanner.tsx`/`InstallPrompt.tsx` (not in the plan's file list) — the plan's `<action>` for Task 2 explicitly requires hiding the offline/install banners under `@media print`, but their DOM lives outside `YearSummary.tsx`'s own subtree (mounted once in `App.tsx`'s shell). A plain, non-hashed attribute lets `YearSummary.module.css` reach them via `:global()` without depending on another component's CSS-module class names — the same class of surgical, additive extension 04-03's SUMMARY documented for `EntryForm`/`ChildForm`/`Dialog`.
- Added `yearlyLimitsSection()`/`yearSummarySection()` scoping helpers to `Settings.flows.test.tsx` and rewrote four pre-existing `getByRole('button', { name: 'Next year' })`/`getByRole('group', { name: 'Selected year' })` queries to use them — introducing the Year summary section's own `YearSwitcher` made those queries ambiguous (two matches) without scoping.
- Same-start-date row ordering pinned to ascending `entryId` (the plan's flagged assumption) — implemented and unit-tested exactly as specified.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] OfflineBanner.tsx/InstallPrompt.tsx needed a print-hide hook to fulfil Task 2's own described print behaviour**
- **Found during:** Task 2
- **Issue:** The plan's Task 2 `<action>` explicitly describes hiding "the offline banner, the install banner and the bottom nav" under `@media print`, but neither component was in the plan's file list, and their rendered DOM sits outside `YearSummary.tsx`'s subtree (mounted once in `App.tsx`'s shell) — a print rule scoped to `YearSummary.module.css`'s local classes alone cannot reach them.
- **Fix:** Added a plain `data-role="app-banner"` attribute to both components' root elements, and a `:global([data-role='app-banner'])` + `:global(nav[aria-label='Primary'])` rule in `YearSummary.module.css`'s `@media print` block.
- **Files modified:** `src/components/OfflineBanner.tsx`, `src/components/InstallPrompt.tsx`, `src/routes/YearSummary.module.css`
- **Verification:** `npm run lint`, `npx tsc -b`, and the full suite (485/485) all pass unchanged — the attribute is additive and touches no existing assertion
- **Committed in:** `293504d` (Task 2 commit)

**2. [Rule 3 - Blocking] Four pre-existing Settings.flows.test.tsx queries became ambiguous once a second YearSwitcher existed**
- **Found during:** Task 3
- **Issue:** `screen.getByRole('button', { name: 'Next year' })` and `screen.getByRole('group', { name: 'Selected year' })`, written when only the Yearly limits section had a switcher, throw "multiple elements found" once the Year summary section's own switcher renders — blocking every test that steps or asserts the Yearly limits year.
- **Fix:** Added `yearlyLimitsSection()`/`yearSummarySection()` helpers (scoped via `within(heading.closest('section'))`) and rewrote the four affected queries to use them.
- **Files modified:** `src/routes/Settings.flows.test.tsx`
- **Verification:** `src/routes/Settings.flows.test.tsx` (32/32 pass, including all pre-existing cases unchanged in intent)
- **Committed in:** `921634c` (Task 3 RED commit — the scoping fix was necessary before the new Year summary tests could even be authored meaningfully)

---

**Total deviations:** 2 auto-fixed (1 Rule 2 — missing critical functionality the plan's own action text required; 1 Rule 3 — a blocking test-ambiguity issue introduced by this plan's own new UI element)
**Impact on plan:** Both are surgical and additive. No architectural change, no new capability beyond what EXP-01/EXP-02 specify, and both are backward-compatible.

## Issues Encountered
- The worktree had no `node_modules` installed at session start (git worktrees don't share `node_modules` with the main checkout) — ran `npm install` before any test could execute. Expected worktree setup, not a plan deviation (same as 04-03).
- `@testing-library/user-event`'s `setup()` internally attaches its own `navigator.clipboard` stub (for `.copy()`/`.paste()`), which silently overwrote a `navigator.clipboard` replacement made *before* `setup()` was called in the Share-fallback test. Fixed by calling `userEvent.setup()` first, then patching `writeText` on the stub `setup()` already installed, rather than replacing `navigator.clipboard` wholesale beforehand — not a plan deviation, a test-authoring pitfall specific to this library.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- This is the last plan in Phase 4. Every one of PWA-01, PWA-02, PWA-03, PWA-04, EXP-01 and EXP-02 is now covered by at least one plan in this phase (EXP-01/EXP-02 by this plan).
- **Outstanding, tracked in STATE.md, not resolved by this plan:** the end-of-phase real-device review still needs a real iPhone — Android install/offline/update flows (04-01/04-02), the six offline-mutation-gate controls (04-03), and this plan's Print/Share-in-standalone-mode check (D5) plus the Settings→History cross-check (D6) are all deferred to that single review pass per `human_verify_mode: end-of-phase`.
- No blockers for closing out Phase 4's automated verification; only the scheduled real-device UAT remains.

## Self-Check: PASSED

All 10 files listed under "Files Created/Modified" verified present on disk (5 created, 5 modified); all 6 commits (`bb81270`, `3c8f3b2`, `6468873`, `293504d`, `921634c`, `d2a1fab`) verified present in `git log --oneline --all`.

---
*Phase: 04-home-screen-app-offline-viewing-year-summary*
*Completed: 2026-09-13*
