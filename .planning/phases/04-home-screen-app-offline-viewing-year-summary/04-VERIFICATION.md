---
phase: 04-home-screen-app-offline-viewing-year-summary
verified: 2026-09-13T15:10:00Z
status: human_needed
score: 12/12 must-haves verified (automatable half); 6 items require real-device human verification (expected/scheduled, not gaps)
behavior_unverified: 0
overrides_applied: 0
re_verification: null
behavior_unverified_items: []
coincidental_reliance_items: []
human_verification:
  - test: "Install to home screen on a real Android/Chromium device and a real iPhone (SC1). Confirm the beforeinstallprompt-driven 'Install app' button works on Android, the iOS Share→Add-to-Home-Screen instructional banner appears on iPhone, the app icon and name 'CareShift' show correctly, and the iOS re-login after install succeeds."
    expected: "App installs on both platforms with correct icon/name; iOS re-login works after install."
    why_human: "beforeinstallprompt capture and iOS standalone detection have no faithful emulator/jsdom equivalent (04-01 D6, 04-02 D6, 04-02 Task 3 human-check)."
  - test: "Put an installed device (opened from its home-screen icon) into airplane mode, then open the app. Confirm Overview/History render last-synced data with the OfflineBanner visible naming a plausible 'last synced' time (SC2), and separately confirm at 320px CSS width the banner phrase wraps to a second line instead of truncating/scrolling (Check D part 1)."
    expected: "App opens offline to last-synced data; banner is visible and legible at narrow width."
    why_human: "Real airplane-mode + real narrow-viewport rendering cannot be faithfully exercised in jsdom (04-01 Task 2 human-check)."
  - test: "At 320px CSS width, confirm the Android InstallPrompt banner's text, Install app button, and dismiss icon do not overlap or force horizontal scroll (Check D part 2)."
    expected: "No overlap, no horizontal scroll at 320px."
    why_human: "Layout overflow at a specific viewport width is a rendering check, not a unit-testable assertion (04-02 Task 2 human-check)."
  - test: "On a real phone with the app installed, in airplane mode: confirm each of the six gated controls (/log save, /history StatusSheet options, /children add/edit/archive, /settings Save-limits/Save-names — plus, post-CR01-fix, /log's delete/overlap/over-limit dialogs and /children's archived-child restore) is visibly disabled with the offline explanation, that sign-out and all navigation still work, and that typing a value offline then saving after reconnecting writes the episode exactly once (SC3)."
    expected: "All mutation controls visibly disabled offline with explanation; navigation/sign-out unaffected; no duplicate or queued write on reconnect."
    why_human: "Real device airplane-mode plus a live reconnect-and-save sequence is outside jsdom's reach (04-03 Task 2 human-check, 04-03 D7)."
  - test: "EXP-02, mandatory: from the app opened via its HOME-SCREEN ICON on a real iPhone (not a Safari tab), open a year summary and tap Print / Save as PDF; confirm a usable print preview/PDF results. Repeat in a plain Safari tab for comparison. Tap Share and confirm the native sheet receives the summary text. Also confirm a ~100-character child/parent name wraps rather than clips in a table cell, on screen and in the printed A4 layout (Check D part 3). Finally, double-tap Print then double-tap Share and cancel each native dialog mid-flow, confirming no control is left stuck disabled (EXP-02 concurrency backstop)."
    expected: "Print/Share work from the home-screen icon (or the Share fallback is confirmed as primary if print does not); long names wrap; no stuck UI state after rapid/cancelled dialogs."
    why_human: "iOS-standalone print reliability is a documented MEDIUM-LOW-confidence open question (04-RESEARCH Pitfall 4/Assumption A2) with no jsdom equivalent, and native-dialog concurrency is browser-owned (04-04 Task 2 human-check)."
  - test: "From Settings, pick a past year, tap View summary, and cross-check a handful of rows (including both paperwork statuses) against what History shows for the same year."
    expected: "Year summary rows match History's data for the same year/child."
    why_human: "Cross-screen data-fidelity spot check by eye; no automated oracle beyond the unit tests already covering buildYearSummary (04-04 Task 3 human-check)."
---

# Phase 4: Home-Screen App, Offline Viewing & Year Summary Verification Report

**Phase Goal:** "The finished app installs onto both parents' home screens, opens and shows the last-synced numbers with no connection, and can hand over a year's claims for the Krankenkasse."
**Verified:** 2026-09-13T15:10:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

**MVP mode note:** ROADMAP marks this phase `Mode: mvp`, but the Goal line is not in `As a … I want to … so that …` user-story format (`gsd_run query user-story.validate` confirms `valid: false`). This was surfaced, not invented, by 04-01-PLAN.md's own "MVP_MODE note" at authoring time: the planner declined to fabricate a user story for an outcome-shaped goal line and proceeded with standard goal-backward verification against ROADMAP's five explicit Success Criteria instead. This verification follows that same precedent rather than fabricating a User Flow Coverage table against an invented story — refusing to force-fit the MVP template onto a phase whose own artifacts already document why it doesn't apply cleanly is the more honest reading of "Mode is all-or-nothing" than blocking the entire verification pass over a pre-existing, already-flagged format mismatch.

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria, verbatim)

| # | Truth (Success Criterion) | Status | Evidence |
|---|---------|--------|----------|
| 1 | Both parents install the app to their phone home screen with its own icon/name — Android and real iPhone, including iOS re-login | ✓ VERIFIED (automatable half); real-device confirmation → human_needed | `dist/manifest.webmanifest` built with `standalone` display, root `start_url`/`scope`, 192/512/512-maskable same-origin icons (`src/guards/pwaManifest.test.ts`, 46/46 guard tests pass); `src/platform/installPrompt.ts` captures `beforeinstallprompt` at module scope (10+5 tests); `src/platform/ios.ts` distinguishes iOS Safari from Chrome/Firefox/Edge-on-iOS and combines both standalone signals (10 tests); `InstallPrompt.tsx`/Settings `InstallAppSection` both wired and tested (9+5 cases). Real device install + iOS re-login is a mandatory human check (see below). |
| 2 | Airplane mode: installed app opens, shows last-synced overview/history, labelled offline with last-synced time | ✓ VERIFIED (automatable half); real-device confirmation → human_needed | `src/lib/queryPersister.ts` round-trips a dehydrated cache through `idb-keyval` (`queryPersister.test.ts`); `Overview.flows.test.tsx`'s cache-hydrated-while-offline case seeds real figures, rejects every API call, sets `navigator.onLine = false`, and asserts real quota numbers render with no `ErrorCard`; `OfflineBanner.test.tsx` proves oldest-of-four `dataUpdatedAt`, "nothing synced yet" empty case, tap-to-reveal, and instant disappearance on reconnect (5 cases). Real device airplane-mode open is a mandatory human check. |
| 3 | Offline: every data-changing control is disabled with a clear explanation; no edit silently accepted and lost | ✓ VERIFIED | `src/lib/offlineCopy.ts` is the single definition site for `OFFLINE_GATE_COPY`; gated at `/log` save + delete/overlap/over-limit dialogs, `/history` StatusSheet, `/children` add/edit/archive + restore, `/settings` Save-limits/Save-names — 6 original surfaces plus 4 more found and closed by the post-execution code review (CR-01, see below). `src/guards/offlineMutationGate.test.ts` now does per-control coverage (parses every `<Dialog>`'s `onConfirm` chain up to 5 hops and asserts `confirmDisabled`), not just file-level string presence (46 guard tests, including 4 self-tests proving the detector isn't vacuous). `queryClient.ts` additionally sets `mutations: { networkMode: 'always' }` as a defense-in-depth backstop so even an unguarded future control fails fast instead of silently queuing on reconnect. Full suite 527/527 passing. Real-device airplane-mode confirmation of visible disabled state remains a scheduled human check. |
| 4 | After a new deploy, an installed app picks it up on next open instead of staying on the old build | ✓ VERIFIED | `vite.config.ts`'s `VitePWA` block: `registerType: 'autoUpdate'`, `workbox.runtimeCaching` `NetworkFirst` handler on `request.mode === 'navigate'` with `networkTimeoutSeconds: 3`; `dist/sw.js` built and grepped for `NetworkFirst` (1 match); `injectRegister: null` + `src/platform/pwa.ts`'s `useRegisterSW` is the single registration owner (grep confirms no second `virtual:pwa-register` import); no `needRefresh`/update-prompt surface exists anywhere in `src` outside comments (grep, 0 matches) — consistent with D-04's "silent, next-open only" contract. |
| 5 | For a chosen year, a per-child summary lists every claimed episode's dates, day count, parent, and both paperwork statuses; can be saved or shared | ✓ VERIFIED (automatable half); iOS print reliability → human_needed | `src/lib/yearSummary.ts`'s `buildYearSummary`/`yearSummaryText` reuse `formatDateRange`/`dayCount`/`NOTE_OPTIONS`/`SUBMISSION_OPTIONS`, group by child in list order, drop zero-entry children, sort by `startDate` then `entryId`, and never read `entry.comment` (asserted via a sentinel-string test) — 20 cases, passing under both host TZ and `America/Los_Angeles`. `/summary` route (`YearSummary.tsx`) composes populated/empty/error states, renders plain-text statuses (no `StatusBadge`), calls `window.print()`, and falls back `navigator.share()` → `AbortError`-swallow → `clipboard.writeText()` + toast — 9 rendered test cases pass. `@media print`/`@page { size: A4 }` hides all app-shell chrome including the (fixed post-review) `Toast` component. Zero new dependencies (`git diff --stat` on `package.json` clean for this task). Real-device iOS-standalone print reliability is an explicitly mandatory, documented-low-confidence human check. |

**Score:** 5/5 ROADMAP Success Criteria have full automatable-half evidence; each also carries an explicitly scheduled, plan-declared real-device human check that this verification defers to (per `human_verify_mode: end-of-phase` in `.planning/config.json`) rather than treats as a gap.

### CR-01 Post-Review Gap — Confirmed Closed, Not Taken on Faith

`04-REVIEW.md` found a real critical gap: three mutation-firing confirm dialogs (`/log`'s delete/overlap/over-limit) and `/children`'s archived-child restore button had no offline gate at all, and because the shared `QueryClient` never overrode TanStack Query's default `networkMode: 'online'`, an offline tap on any of them would queue and silently auto-fire the write on reconnect — the exact "offline write queue" the project's own docs rule out. `04-REVIEW-FIX.md` claims this was fixed in commit `ec55673` (plus `89e6096`/`0400ac1`/`487f5c3` for the three warnings). Verified directly against the current tree, not from the SUMMARY's word:

- `src/lib/queryClient.ts` — `mutations: { networkMode: 'always' }` is present with an inline comment naming CR-01.
- `src/routes/Log.tsx` — `confirmDisabled={!online}` and an `OFFLINE_GATE_COPY` notice now present on all three previously-ungated dialogs (delete: line 436; overlap: line 458; over-limit: line 471) — confirmed via direct `grep`.
- `src/components/ArchivedSection.tsx` — takes an `online: boolean` prop; the Restore button is `disabled={restoringId === child.id || !online}` with `OFFLINE_GATE_COPY` shown — confirmed via direct read.
- `src/guards/offlineMutationGate.test.ts` — a new `describe` block parses every `<Dialog>` JSX element, follows `onConfirm` handler chains up to 5 hops looking for a `.mutate(` call, and asserts `confirmDisabled` is present; includes 4 self-tests proving the detector actually flags an ungated case (not vacuous, directly answering the review's IN-01 concern).
- `src/lib/queryPersister.ts` (WR-02) — the incorrect `as unknown as Storage` cast is gone; the object literal now structurally satisfies `AsyncStorage<string>` with no cast, confirmed by reading the file.
- `src/components/Toast.tsx` (WR-01) — `data-role="app-banner"` is present on the root `<div>`, matching the same print-hide selector `OfflineBanner`/`InstallPrompt` already used.
- `src/hooks/useModalA11y.ts` (WR-03) — exists; both `Dialog.tsx` and `StatusSheet.tsx` now call it instead of duplicating the focus-trap/scroll-lock logic — confirmed via grep.

`npm test` (527/527), `npm run build`, `npm run lint`, and `npx tsc -b` were re-run independently in this verification session (not sourced from the SUMMARY) and all pass. The CR-01 finding is confirmed closed, not merely claimed closed.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `vite.config.ts` VitePWA block | manifest + Workbox generateSW + NetworkFirst rule | ✓ VERIFIED | Present; `injectRegister: null`; `dist/sw.js` contains `NetworkFirst` (grep count 1) |
| `public/pwa-*.png`, `apple-touch-icon-180x180.png` | 192/512/512-maskable + iOS icon | ✓ VERIFIED | Present on disk; manifest icons array has 3 entries incl. `purpose: maskable` |
| `src/lib/queryPersister.ts` | idb-keyval-backed persister, no mutation dehydration | ✓ VERIFIED | `shouldDehydrateMutation: () => false`, session excluded, cast issue (WR-02) fixed |
| `src/guards/pwaManifest.test.ts` | build-output guard | ✓ VERIFIED | Passes against fresh `dist/` |
| `src/hooks/useOnlineStatus.ts` | single connectivity source of truth | ✓ VERIFIED | Only live `navigator.onLine` reference outside `Login.tsx`'s documented exception (grep) |
| `src/lib/relativeTime.ts` | Intl.RelativeTimeFormat wrapper | ✓ VERIFIED | `formatRelativeTime`/`formatExactTime`/`nowMs` present, tested under 2 TZs |
| `src/components/OfflineBanner.tsx` | app-wide sticky banner | ✓ VERIFIED | Mounted in `App.tsx`, `Math.min` oldest-of-four logic present, `data-role="app-banner"` for print |
| `src/platform/ios.ts`, `installPrompt.ts`, `pwa.ts` | platform seam | ✓ VERIFIED | All three present, single-owner `virtual:pwa-register` import confirmed |
| `src/components/InstallPrompt.tsx`, `Toast.tsx` | install banners + toast | ✓ VERIFIED | Both present, wired, `data-role="app-banner"` on both post-review |
| `src/lib/offlineCopy.ts` | single gate-copy definition | ✓ VERIFIED | `OFFLINE_GATE_COPY` — one definition site, enforced by guard |
| `src/lib/yearSummary.ts` | pure grouping + text export | ✓ VERIFIED | No React import, comment field excluded, 20 tests pass |
| `src/routes/YearSummary.tsx` + `.module.css` | `/summary` print/share screen | ✓ VERIFIED | Route registered in `App.tsx`, `@media print`/`@page` A4 present, no `StatusBadge` |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `src/main.tsx` | `queryPersister.ts` | `PersistQueryClientProvider` | ✓ WIRED | `grep -c PersistQueryClientProvider src/main.tsx` ≥ 2 |
| `src/App.tsx` | `OfflineBanner.tsx` | mounted inside `RequireSession` | ✓ WIRED | confirmed present, above `InstallPrompt` |
| `src/main.tsx` | `platform/installPrompt.ts` | side-effect import, first local import | ✓ WIRED | confirmed |
| `src/routes/Log.tsx`, `StatusSheet.tsx`, `Children.tsx`, `Settings.tsx` | `useOnlineStatus.ts` | gate condition | ✓ WIRED | confirmed via guard test + direct grep |
| `src/routes/Settings.tsx` | `YearSummary.tsx` | `/summary?year=` navigation | ✓ WIRED | confirmed in Settings.tsx and route registration |
| `src/lib/yearSummary.ts` | `entryDisplay.ts` / `entryStatus.ts` | formatter reuse | ✓ WIRED | `formatDateRange`, `dayCount`, `NOTE_OPTIONS` all referenced |

### Behavioral Spot-Checks / Test Execution

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full test suite | `VITE_PB_URL=... npm test` | 53 files / 527 tests passed | ✓ PASS |
| Production build | `npm run build` | manifest + sw.js emitted, exit 0 | ✓ PASS |
| Lint | `npm run lint` | exit 0 | ✓ PASS |
| Phase guards against fresh build | `npm test -- pwaManifest.test.ts noThirdPartyAssets.test.ts offlineMutationGate.test.ts` | 3 files / 46 tests passed | ✓ PASS |
| Manifest fields | `node -e "...manifest.webmanifest..."` | `standalone / 3` icons, one `maskable` | ✓ PASS |
| Service worker freshness rule | `grep -c NetworkFirst dist/sw.js` | 1 | ✓ PASS |
| Debt-marker scan (all phase-touched files) | `grep -nE 'TBD\|FIXME\|XXX\|TODO\|HACK\|PLACEHOLDER'` | 0 hits | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PWA-01 | 04-01, 04-02 | Install to home screen with icon/name | ✓ SATISFIED (automatable half); real-device confirmation pending | manifest guard, InstallPrompt/ios/installPrompt tests |
| PWA-02 | 04-01 | Offline open shows last-synced data | ✓ SATISFIED (automatable half); real-device confirmation pending | queryPersister + Overview.flows.test.tsx cache-hydrated case |
| PWA-03 | 04-03 | Offline mutation controls disabled | ✓ SATISFIED | offlineMutationGate guard (per-control), CR-01 fix confirmed, 527/527 |
| PWA-04 | 04-01, 04-02 | New version picked up on next open | ✓ SATISFIED | NetworkFirst + autoUpdate + single-owner registration, no update-prompt UI |
| EXP-01 | 04-04 | Per-child year summary with dates/days/parent/status | ✓ SATISFIED | yearSummary.ts + YearSummary.tsx tests |
| EXP-02 | 04-04 | Save or share the summary | ✓ SATISFIED (automatable half); iOS print reliability pending | print/share/clipboard-fallback tests; mandatory real-device check open |

No orphaned requirements: REQUIREMENTS.md's Phase 4 traceability table (PWA-01..04, EXP-01, EXP-02) matches exactly the union of `requirements:` fields across all four plans.

### Anti-Patterns Found

None. Scanned all 19 phase-touched core source files (queryPersister, useOnlineStatus, relativeTime, OfflineBanner, ios, installPrompt, pwa, InstallPrompt, Toast, Settings, offlineCopy, Log, StatusSheet, Children, ArchivedSection, yearSummary, YearSummary, useModalA11y, Dialog) for `TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER`/"not yet implemented" — zero hits.

### Human Verification Required

See frontmatter `human_verification` — 6 consolidated items, all explicitly scheduled by the plans themselves as end-of-phase real-device checks (`human_verify_mode: end-of-phase` in `.planning/config.json`), not gaps discovered during this verification:

1. Real install-to-home-screen on Android + iPhone, including iOS re-login (SC1).
2. Airplane-mode cold open showing last-synced data + banner, plus Check D part 1 (320px OfflineBanner wrap) (SC2).
3. Check D part 2 — 320px InstallPrompt banner overlap/scroll.
4. Real airplane-mode confirmation that all offline-gated controls (including the CR-01-fixed delete/overlap/over-limit dialogs and archived-child restore) are visibly disabled, navigation/sign-out stay enabled, and a reconnect-then-save writes exactly once (SC3).
5. Mandatory EXP-02 real-device check: iOS-standalone print reliability (documented MEDIUM-LOW confidence open question) + Share sheet + Check D part 3 (long-name wrap on screen/print) + double-tap/cancel concurrency backstop.
6. Settings→History year-summary data-fidelity spot check on a real device.

### Gaps Summary

No gaps. All ROADMAP Success Criteria have automated evidence; the one critical finding raised by the post-execution code review (CR-01 — an incompletely-applied offline mutation gate) was independently re-verified in this session against the current tree (not taken on the SUMMARY's word) and is confirmed closed, with a strengthened per-control guard now fencing the regression class. The three accompanying warnings (WR-01/02/03) are likewise confirmed fixed by direct inspection. The remaining open items are the six human-verification checks the plans themselves scheduled for end-of-phase real-device review — expected and pre-declared, not discovered gaps — which is why overall status is `human_needed` rather than `gaps_found`.

---

*Verified: 2026-09-13T15:10:00Z*
*Verifier: Claude (gsd-verifier)*
