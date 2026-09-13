---
status: testing
phase: 04-home-screen-app-offline-viewing-year-summary
source: [04-VERIFICATION.md]
started: 2026-09-13T13:07:25.641Z
updated: 2026-09-13T13:07:25.641Z
---

## Current Test

number: 1
name: Real install-to-home-screen on Android + iPhone, including iOS re-login (SC1)
expected: |
  App installs on both platforms with correct icon/name ("CareShift"); the
  beforeinstallprompt-driven "Install app" button works on Android, the iOS
  Share -> Add-to-Home-Screen instructional banner appears on iPhone, and the
  iOS re-login after install succeeds.
awaiting: user response

## Tests

### 1. Real install-to-home-screen on Android + iPhone, including iOS re-login (SC1)
expected: App installs on both platforms with correct icon/name; iOS re-login works after install.
result: [pending]

### 2. Airplane-mode cold open showing last-synced data + banner, plus 320px OfflineBanner wrap (SC2, Check D part 1)
expected: |
  With an installed device (opened from its home-screen icon) in airplane mode,
  Overview/History render last-synced data with the OfflineBanner visible
  naming a plausible "last synced" time. At 320px CSS width the banner phrase
  wraps to a second line instead of truncating or scrolling.
result: [pending]

### 3. 320px InstallPrompt banner overlap/scroll (Check D part 2)
expected: At 320px CSS width, the Android InstallPrompt banner's text, Install app button, and dismiss icon do not overlap or force horizontal scroll.
result: [pending]

### 4. Real airplane-mode confirmation of all offline-gated controls + reconnect-then-save-once (SC3)
expected: |
  On a real phone in airplane mode, all mutation controls (/log save,
  /history StatusSheet options, /children add/edit/archive, /settings
  Save-limits/Save-names, plus the CR-01-fixed /log delete/overlap/over-limit
  dialogs and /children's archived-child restore) are visibly disabled with
  the offline explanation. Sign-out and all navigation still work. Typing a
  value offline then saving after reconnecting writes the episode exactly once
  (no duplicate, no queued write).
result: [pending]

### 5. EXP-02 mandatory: iOS-standalone print reliability + Share sheet + long-name wrap + concurrency backstop
expected: |
  From the app opened via its HOME-SCREEN ICON on a real iPhone (not a Safari
  tab), Print / Save as PDF produces a usable print preview/PDF (repeat in a
  plain Safari tab for comparison — if it only works there, Share becomes the
  primary path). Share opens the native sheet with the summary text. A
  ~100-character child/parent name wraps rather than clips in a table cell, on
  screen and in the printed A4 layout (Check D part 3). Double-tapping Print
  then Share and cancelling each native dialog mid-flow leaves no control
  stuck disabled.
result: [pending]

### 6. Settings -> History year-summary data-fidelity spot check
expected: From Settings, picking a past year and tapping View summary shows rows (dates, days, parent, both paperwork statuses) matching what History shows for the same year/child.
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
