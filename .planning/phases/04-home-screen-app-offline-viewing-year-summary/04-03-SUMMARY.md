---
phase: 04-home-screen-app-offline-viewing-year-summary
plan: 03
subsystem: pwa
tags: [offline, useOnlineStatus, react, forms, dialog]

requires:
  - phase: 04-01
    provides: "useOnlineStatus() — the single app-wide connectivity source of truth"
  - phase: 04-02
    provides: "Settings screen with Yearly limits, Parent names, Install app sections (extension point for this plan's gating)"
provides:
  - "src/lib/offlineCopy.ts — OFFLINE_GATE_COPY, the single definition site for the offline mutation-gate sentence"
  - "Offline mutation gate wired at all six specified controls: /log's save control, /history's StatusSheet status options, /children's add/edit/archive actions, /settings' Save-limits and Save-names controls"
  - "src/guards/offlineMutationGate.test.ts — source-scan guard proving every gated file references useOnlineStatus + OFFLINE_GATE_COPY and that the gate sentence has exactly one definition site"
  - "EntryForm/ChildForm offlineNotice prop pattern — reusable slot for gate copy, mutually exclusive with each form's own save-failure message"
  - "Dialog.tsx confirmDisabled prop — additive, default-false, gates a Dialog's confirm action without touching Cancel or any other Dialog usage"
affects: [04-04-year-summary]

actuals:
  tokens: 10450
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "offlineNotice?: ReactNode prop on EntryForm/ChildForm — rendered in the same slot as the save-failure message, mutually exclusive with it, disables the submit control without changing its label (unlike `submitting`/inFlight)"
    - "Self-contained gating: each gated component/section calls useOnlineStatus() itself rather than receiving a boolean prop from its parent route — matches the established 'no prop-drilling for cross-cutting state' convention (BottomNav, OfflineBanner)"
    - "Dialog confirmDisabled — an additive, default-false prop so a single Dialog usage (the /children archive confirm) can gate its mutation-firing action without any other Dialog call site in the app being affected"

key-files:
  created:
    - src/lib/offlineCopy.ts
    - src/guards/offlineMutationGate.test.ts
    - src/routes/Children.flows.test.tsx
  modified:
    - src/routes/Log.tsx
    - src/components/EntryForm.tsx
    - src/components/EntryForm.module.css
    - src/routes/Log.flows.test.tsx
    - src/components/StatusSheet.tsx
    - src/components/StatusSheet.module.css
    - src/routes/History.flows.test.tsx
    - src/routes/Children.tsx
    - src/components/ChildForm.tsx
    - src/components/ChildForm.module.css
    - src/components/Dialog.tsx
    - src/routes/Children.module.css
    - src/routes/Settings.tsx
    - src/routes/Settings.flows.test.tsx

key-decisions:
  - "Extended EntryForm.tsx and ChildForm.tsx (not in the plan's file list) with an offlineNotice prop, because the plan's acceptance criteria required useOnlineStatus()/OFFLINE_GATE_COPY to appear in Log.tsx/Children.tsx directly, but the actual save controls and their save-failure copy slots live in EntryForm/ChildForm — the plan's file list underestimated the real DOM ownership."
  - "Extended Dialog.tsx (not in the plan's file list) with a confirmDisabled prop, defaulting to false, so only the /children archive dialog's confirm button gates while every other Dialog usage (delete, overlap, over-limit, sign-out confirms) is unaffected."
  - "The /children 'archive action' gated is the Dialog's confirm button, not the trigger icon that opens the dialog — consistent with the app-wide rule that opening a form/dialog is pure navigation and only the actual mutation-firing control gates."
  - "userEvent.click (not fireEvent.click) is required to assert a disabled radio input truly blocks interaction — a scratch probe confirmed jsdom's fireEvent.click bypasses the disabled attribute's activation-behavior check for radio/checkbox inputs (a jsdom limitation, not a React or app bug), while userEvent.click and disabled <button> elements both correctly block."

patterns-established:
  - "Every mutation-triggering control's gate condition is `existingDisabledExpression || !online` (or, for a Dialog confirm, `confirmDisabled={!online}`) — additive to existing validation/in-flight logic, never a replacement."
  - "The offlineMutationGate.test.ts guard's GATED_FILES array is the single place to extend when a new mutation surface is added anywhere in the app."

requirements-completed: [PWA-03]

coverage:
  - id: D1
    description: "/log's save control disables while offline with the shared gate copy, stays mutually exclusive with the save-failure message, and a mid-edit connectivity drop preserves typed values with no auto-submit on reconnect"
    requirement: "PWA-03"
    verification:
      - kind: unit
        ref: "src/routes/Log.flows.test.tsx#PWA-03 — offline mutation gate on /log save control (5 cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "/history's StatusSheet status options disable while offline with the gate copy shown once (not per-option), and navigation away from History stays enabled"
    requirement: "PWA-03"
    verification:
      - kind: unit
        ref: "src/routes/History.flows.test.tsx#PWA-03 — offline mutation gate on /history StatusSheet (4 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "/children's add-child submit, edit-save, and archive confirm actions all disable while offline with the gate copy shown, the child-name input stays typable, and all three re-enable online"
    requirement: "PWA-03"
    verification:
      - kind: unit
        ref: "src/routes/Children.flows.test.tsx#PWA-03 — offline mutation gate on /children (8 cases)"
        status: pass
    human_judgment: false
  - id: D4
    description: "/settings' Save-limits and Save-names controls disable while offline with the gate copy shown once per section; sign-out, the Install app button, and the year switcher all stay enabled offline"
    requirement: "PWA-03"
    verification:
      - kind: unit
        ref: "src/routes/Settings.flows.test.tsx#PWA-03 — offline mutation gate on /settings (6 cases)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A source-scan guard fails the build if any of the four gated files stops referencing useOnlineStatus/OFFLINE_GATE_COPY, or if the gate sentence appears anywhere outside src/lib/offlineCopy.ts"
    requirement: "PWA-03"
    verification:
      - kind: unit
        ref: "src/guards/offlineMutationGate.test.ts (5 cases)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Full suite (450 tests) and the America/Los_Angeles timezone pass both green; lint and typecheck clean"
    verification:
      - kind: unit
        ref: "npm test (450/450 pass); npm run test:tz (450/450 pass); npm run lint; npx tsc -b"
        status: pass
    human_judgment: false
  - id: D7
    description: "Real airplane-mode verification on a real phone: each of the six gated controls visibly unavailable with the explanation, sign-out and navigation still work, and a value typed offline then saved after reconnecting writes exactly once"
    verification: []
    human_judgment: true
    rationale: "Inherently manual — no automated substitute for a real device's airplane-mode behavior and human visual confirmation of the disabled-state styling; deferred to the end-of-phase real-device review per human_verify_mode: end-of-phase (config.json), consistent with 04-01/04-02's D6."

duration: ~25min
completed: 2026-09-13
status: complete
---

# Phase 4 Plan 3: Offline Mutation Gate Summary

**All six PWA-03 mutation-triggering controls (`/log` save, `/history` StatusSheet, `/children` add/edit/archive, `/settings` Save-limits/Save-names) disable while offline behind one shared `useOnlineStatus()` hook and one shared `OFFLINE_GATE_COPY` sentence, fenced by a source-scan guard.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-09-13T13:46:00+02:00 (approx.)
- **Completed:** 2026-09-13T14:12:00+02:00
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments
- A single new module (`src/lib/offlineCopy.ts`) defines the exact offline-gate sentence once; every gated screen imports it rather than writing its own variant, and a new source-scan guard (`src/guards/offlineMutationGate.test.ts`) fails the build if a screen ever drifts.
- `/log`'s save control and `/history`'s `StatusSheet` status options both disable while offline with the shared copy visible, proven with zero-API-call assertions and a mid-edit connectivity-drop case showing typed values survive and nothing auto-submits on reconnect.
- `/children`'s add/edit form submit and the archive confirm dialog, and `/settings`' Save-limits/Save-names controls, all gate the same way — while sign-out, the Install app button, the year switcher, and every navigation/open-dialog trigger stay enabled offline, matching the UI-SPEC's "only the mutation itself is gated" rule.
- Full suite (450/450) and the `America/Los_Angeles` timezone pass both green; lint and typecheck clean.

## Task Commits

Each task followed RED → GREEN (TDD):

1. **Task 1: Gate the episode surfaces — /log's save and /history's StatusSheet**
   - `631c39b` test(04-03): add failing tests for the offline mutation gate on /log and /history (RED)
   - `732ffb6` feat(04-03): gate the episode surfaces — /log save control and /history StatusSheet (PWA-03) (GREEN)
2. **Task 2: Gate the household surfaces — /children and /settings — and fence the gate with a guard**
   - `e7ff976` test(04-03): add failing tests for the offline mutation gate on /children and /settings (RED)
   - `efa9df9` feat(04-03): gate the household surfaces — /children and /settings (PWA-03) (GREEN)

**Plan metadata commit:** pending (this SUMMARY.md's own commit, made by the caller per worktree protocol)

## Files Created/Modified
- `src/lib/offlineCopy.ts` - `OFFLINE_GATE_COPY`, the single definition site for the gate sentence
- `src/routes/Log.tsx` - `useOnlineStatus()` call, passes `offlineNotice` to `EntryForm`
- `src/components/EntryForm.tsx` + `.module.css` - new `offlineNotice` prop; disables the submit control and renders the gate copy in the save-failure slot
- `src/routes/Log.flows.test.tsx` - 5 new offline-gate cases
- `src/components/StatusSheet.tsx` + `.module.css` - self-contained `useOnlineStatus()`, disables `StatusFields`, renders the gate copy once above the option group
- `src/routes/History.flows.test.tsx` - 4 new offline-gate cases (added a nav link to prove routing stays enabled)
- `src/routes/Children.tsx` - `useOnlineStatus()`, passes `offlineNotice` to `ChildForm`, gates the archive `Dialog`'s confirm
- `src/components/ChildForm.tsx` + `.module.css` - the same `offlineNotice` pattern as `EntryForm`
- `src/components/Dialog.tsx` - new `confirmDisabled` prop, default `false`
- `src/routes/Children.module.css` - `.offlineNotice` class for the archive dialog's gate copy
- `src/routes/Children.flows.test.tsx` - new file, 8 offline-gate cases
- `src/routes/Settings.tsx` - `useOnlineStatus()` inside `YearlyLimitsSection` and `ParentNamesSection`, each gating its own Save button
- `src/routes/Settings.flows.test.tsx` - 6 new offline-gate cases
- `src/guards/offlineMutationGate.test.ts` - new source-scan guard, 5 cases

## Decisions Made
- `EntryForm.tsx`/`ChildForm.tsx` gained an `offlineNotice?: ReactNode` prop even though neither file was in the plan's file list — the plan's acceptance criteria required `useOnlineStatus()`/`OFFLINE_GATE_COPY` to be referenced in `Log.tsx`/`Children.tsx`, but the actual save button and save-failure copy slot the plan describes both live inside these form components, not the route files directly.
- `Dialog.tsx` gained an additive `confirmDisabled?: boolean` prop (default `false`) so only the `/children` archive dialog's confirm action gates — every other Dialog call site (delete, overlap, over-limit, sign-out) is untouched by default.
- The "/children archive action" that gates is the Dialog's confirm button, not the trigger icon that opens the dialog — opening a dialog is pure navigation, consistent with how opening the add/edit form itself is never gated.
- Tests that assert a disabled radio blocks interaction use `userEvent.click`, not `fireEvent.click` — a scratch probe (not committed) confirmed `fireEvent.click` on a disabled radio input still toggles `.checked` in this project's jsdom setup (a known jsdom activation-behavior gap for radio/checkbox inputs), while `userEvent.click` and disabled `<button>` elements both correctly block the interaction.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2/3 - Missing critical functionality / blocking] EntryForm.tsx and EntryForm.module.css needed a new prop to actually gate /log's save control**
- **Found during:** Task 1
- **Issue:** The plan's file list for Task 1 covers `Log.tsx` but not `EntryForm.tsx`. The save button and the save-failure copy slot the plan's `<action>` describes both render inside `EntryForm.tsx`; `Log.tsx` alone has no DOM to gate.
- **Fix:** Added an `offlineNotice?: ReactNode` prop to `EntryForm`, rendered in the same slot as the save-failure message (mutually exclusive), and used to additionally disable the submit `Button`. `Log.tsx` computes the value from its own `useOnlineStatus()` call and `OFFLINE_GATE_COPY` import, satisfying the plan's literal acceptance-criteria greps on `Log.tsx`.
- **Files modified:** `src/components/EntryForm.tsx`, `src/components/EntryForm.module.css`
- **Verification:** `src/routes/Log.flows.test.tsx` (5/5 new cases pass)
- **Committed in:** `732ffb6` (Task 1 commit)

**2. [Rule 2/3 - Missing critical functionality / blocking] ChildForm.tsx/.module.css and Dialog.tsx needed the same treatment for /children**
- **Found during:** Task 2
- **Issue:** Same class of gap as #1 — `Children.tsx`'s add/edit submit control lives in `ChildForm.tsx`, and the archive confirm action lives in the shared `Dialog.tsx` component, neither of which was in the plan's file list.
- **Fix:** Mirrored `EntryForm`'s `offlineNotice` pattern in `ChildForm`. Added an additive `confirmDisabled?: boolean` prop (default `false`) to `Dialog.tsx` so only the archive dialog's confirm action gates.
- **Files modified:** `src/components/ChildForm.tsx`, `src/components/ChildForm.module.css`, `src/components/Dialog.tsx`
- **Verification:** `src/routes/Children.flows.test.tsx` (8/8 cases pass); full suite unaffected (450/450) since `confirmDisabled` defaults to `false` for every other Dialog usage
- **Committed in:** `efa9df9` (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (both Rule 2/Rule 3 — missing critical functionality the plan's file list omitted)
**Impact on plan:** Both are surgical, additive extensions required to make the plan's own described behavior actually reach the rendered DOM. No architectural change, no new capability beyond what PWA-03 specifies, and both are backward-compatible (new optional props defaulting to unchanged behavior).

## Issues Encountered
- `fireEvent.click` on a disabled radio input does not block the interaction in this project's jsdom test environment (a jsdom limitation, not an app bug) — confirmed via a throwaway scratch probe, not committed. Switched the relevant History test assertion to `userEvent.click`, which correctly respects `disabled`. Button elements were unaffected (jsdom correctly blocks `fireEvent.click` on disabled buttons).
- The worktree had no `node_modules` installed at session start (git worktrees don't share `node_modules` with the main checkout); ran `npm install` before any test could execute. This is expected worktree setup, not a plan deviation.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 04-04 (year summary) is unaffected by this plan's surfaces — it introduces a new route (`/summary`) with no mutation-triggering controls of its own (a printable/shareable read view), so it needs no entry in `GATED_FILES`.
- **Blocker (pre-existing, tracked in STATE.md):** the end-of-phase real-device airplane-mode review (all six gated controls, sign-out/navigation staying enabled, and the "type offline → save online → writes exactly once" flow) still needs a real phone — not resolved by this plan, not blocking further Phase 4 plan execution.

## Self-Check: PASSED

All 17 files listed under "Files Created/Modified" verified present on disk (10 modified, 3 created plus the 4 test files already counted in modified); all 4 commits (`631c39b`, `732ffb6`, `e7ff976`, `efa9df9`) verified present in `git log --oneline --all`.

---
*Phase: 04-home-screen-app-offline-viewing-year-summary*
*Completed: 2026-09-13*
