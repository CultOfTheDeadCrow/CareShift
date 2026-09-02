---
status: testing
phase: 02-sick-day-logging-paperwork
source: [02-VERIFICATION.md]
started: 2026-09-02T13:30:00Z
updated: 2026-09-02T13:30:00Z
---

## Current Test

number: 1
name: WINDOWS #5 — Log to History rendered flow
expected: |
  Sign in, from /history open /log, choose a child and parent, set a first day,
  leave last day empty, save. The episode appears as the newest row on /history
  with a formatted date range and a "1 day" secondary line.
awaiting: user response

## Tests

### 1. WINDOWS #5 — Log to History rendered flow
expected: Sign in, from /history open /log, choose a child and parent, set a first day, leave last day empty, save. The episode appears as the newest row on /history with a formatted date range and a "1 day" secondary line.
result: [pending]

### 2. WINDOWS #6 — Cross-year no-request
expected: In create mode enter first day 2026-12-20 and last day 2027-01-03. The cross-year message renders under the date block, Save stays inert, and the browser network panel shows no POST.
result: [pending]

### 3. WINDOWS #7 — Delete-failure dialog
expected: With PocketBase stopped, open a saved episode and confirm Delete. The confirm dialog stays open and shows the delete-failure copy inside it; no success navigation.
result: [pending]

### 4. WINDOWS #8 — Edit round-trip + overlap
expected: Edit child/parent/both dates/both statuses/note on a saved episode, save, reopen, confirm persistence; then log an overlapping episode for the same child under the other parent (primary-button warning names the other parent/child/range, still saves); a different child on the same dates shows no dialog.
result: [pending]

### 5. WINDOWS #9 — History filter + empty states
expected: Narrow by each of the three controls in turn; set filters that match nothing; delete every episode. List stays correct and newest-first under each filter; the no-match line plus a working Clear filters link appears; the never-logged empty state with its primary button appears when the household has no episodes.
result: [pending]

### 6. WINDOWS #10 — Inline status revert-on-failure
expected: With PocketBase stopped, change a status from the bottom sheet. The radio and the row badge revert to the last saved value and the update-failure copy shows with the sheet still open.
result: [pending]

### 7. WINDOWS #11 — Quick-log two-tap
expected: From Overview tap "Log sick day" with storage cleared (blank form, today's date), save, land on the edit view with the saved-confirmation banner; return to Overview, tap again and confirm the same child+parent are visibly pre-selected; archive that child and confirm no pre-selection. Exactly two taps to a saved sick day on the second use.
result: [pending]

### 8. Cross-device propagation (SC1 tail clause)
expected: Changes on one device appear on the other after a focus refetch. (Deferred with the follow-up infra plan as in Phase 1 — no deployed multi-device environment yet.)
result: [pending]

### 9. Flagged judgment-tier prohibitions (LOG-03, LOG-09, LOG-10)
expected: Confirm no phase copy frames a figure as a legal entitlement/insurance guarantee (LOG-03); the overlap warning never shames or blocks (LOG-09); quick-log never silently assigns a child/parent (LOG-10).
result: [pending]

### 10. Visual / UI-SPEC copy pass on a 375px viewport
expected: ChildChips, ParentSegmented, native date inputs at 16px (no iOS zoom), StatusBadge treatments, StatusSheet slide-up + reduced-motion, the verbatim Copywriting Contract strings across EntryForm / delete dialog / overlap dialog / History empty states / status sheet. Type at the four defined sizes only; 44px tap targets; sheet and dialogs trap focus, close on Escape/backdrop, restore opener focus; every contract string matches character-for-character.
result: [pending]

## Summary

total: 10
passed: 0
issues: 0
pending: 10
skipped: 0
blocked: 0

## Gaps
