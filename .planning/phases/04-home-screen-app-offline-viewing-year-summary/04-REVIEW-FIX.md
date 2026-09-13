---
phase: 04-home-screen-app-offline-viewing-year-summary
fixed_at: 2026-09-13T13:00:38Z
review_path: .planning/phases/04-home-screen-app-offline-viewing-year-summary/04-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 04: Code Review Fix Report

**Fixed at:** 2026-09-13T13:00:38Z
**Source review:** .planning/phases/04-home-screen-app-offline-viewing-year-summary/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope (critical + warning): 4
- Fixed: 4
- Skipped: 0

## Fixed Issues

### CR-01: Offline mutation gate (PWA-03) is inconsistently applied — some mutations queue and auto-fire on reconnect while offline

**Files modified:** `src/lib/queryClient.ts`, `src/lib/queryClient.test.ts`, `src/routes/Log.tsx`, `src/routes/Log.module.css`, `src/routes/Children.tsx`, `src/components/ArchivedSection.tsx`, `src/components/ArchivedSection.module.css`, `src/guards/offlineMutationGate.test.ts`
**Commit:** `ec55673`
**Applied fix:** Implemented both halves of the review's suggested fix (app-wide backstop + per-control gating), not just one:

1. **`src/lib/queryClient.ts`** — added `mutations: { networkMode: 'always' }` to the shared `QueryClient`'s `defaultOptions`. This is the app-wide backstop: TanStack Query's default `networkMode: 'online'` pauses a mutation fired while offline and auto-replays it the instant `navigator.onLine` flips back — exactly the offline write-queue behavior the project's ROADMAP and `queryPersister.ts`'s own header rule out. `'always'` makes `.mutate()` attempt the network call immediately regardless of connectivity, so an offline mutation now fails fast through the normal `onError`/`isError` path instead of silently queuing — closing the hole even for any future control that forgets to gate itself. Added a regression test in `queryClient.test.ts` asserting this default.
2. **`src/routes/Log.tsx` + `Log.module.css`** — added `confirmDisabled={!online}` and an inline `OFFLINE_GATE_COPY` notice to all three previously-ungated confirm dialogs: the delete-episode dialog, the overlap ("Save anyway") dialog, and the over-limit ("Save anyway") dialog. Added the matching `.offlineNotice` CSS class (mirrors `Children.module.css`'s existing rule).
3. **`src/components/ArchivedSection.tsx` + `.module.css`, `src/routes/Children.tsx`** — added an `online: boolean` prop to `ArchivedSection`; the Restore button is now `disabled={restoringId === child.id || !online}` and shows `OFFLINE_GATE_COPY` while offline. `Children.tsx` wires its existing `online` value through.
4. **`src/guards/offlineMutationGate.test.ts`** — per the review's IN-01 note and the orchestrator's explicit instruction, strengthened this guard beyond file-level string presence. Added a new `describe` block that parses every `<Dialog>` JSX element in every non-test `.tsx` source file, resolves whether its `onConfirm` handler (directly, or transitively through same-file helper functions up to 5 call-hops — enough to follow chains like `confirmOverlap` → `runOverLimitGateThenMutate` → `runMutation` → `add.mutate(...)`) ever reaches a `.mutate(` call, and asserts that any such Dialog carries `confirmDisabled`. Included 4 self-tests (using synthetic vulnerable/gated/chained/benign JSX snippets) proving the detector itself is not vacuous — directly answering IN-01's complaint that the original guard was satisfied by any single gated control in a file.

**Verification:** Tier 1 (re-read all modified sections) + Tier 2 (`tsc --noEmit` clean, `eslint` clean, `vitest run` — 527/527 passing including 42/42 in the strengthened guard file) + a full production `npm run build` succeeded. This finding is a source-scan / structural fix, not an algorithmic judgment call, so it is marked `fixed` (not "requires human verification").

### WR-01: Year Summary print output can leak transient toasts into the printed/PDF document

**Files modified:** `src/components/Toast.tsx`, `src/components/Toast.test.tsx`
**Commit:** `89e6096`
**Applied fix:** Added `data-role="app-banner"` to `Toast`'s root `<div>` — the exact attribute `YearSummary.module.css`'s existing `@media print` rule already hides (`:global([data-role='app-banner'])`), so a transient toast (the one-time "works offline now" toast, or the Share-fallback "Copied — paste into Mail or Notes." toast) can no longer render on top of the printed/PDF document. Added a regression test asserting the attribute is present. Verified with `vitest run` (Toast + YearSummary suites pass), `tsc --noEmit`, and `eslint`.

### WR-02: `queryPersister.ts` casts the storage adapter to the wrong, unrelated type

**Files modified:** `src/lib/queryPersister.ts`
**Commit:** `0400ac1`
**Applied fix:** Dropped the `as unknown as Storage` cast entirely (the simpler of the review's two suggested fixes) rather than importing `AsyncStorage` from a transitive-only package. Verified the object literal already structurally satisfies `createAsyncStoragePersister`'s `AsyncStorage<string> | undefined | null` parameter type — idb-keyval's `get`/`set`/`del` return `Promise<...>`, which is assignable to `AsyncStorage`'s `MaybePromise<...>` members — confirmed by `tsc --noEmit` passing cleanly with no cast at all. This restores TypeScript's ability to catch a future shape mismatch (e.g. a typo'd method name) at this exact call site. Verified with `vitest run` (`queryPersister.test.ts` passes) and `eslint`.

### WR-03: Focus-trap/body-scroll-lock logic is duplicated verbatim between `Dialog.tsx` and `StatusSheet.tsx`

**Files modified:** `src/hooks/useModalA11y.ts` (new), `src/components/Dialog.tsx`, `src/components/StatusSheet.tsx`, `src/guards/historyScreenState.test.ts`
**Commit:** `487f5c3`
**Applied fix:** Extracted the review's suggested `useModalA11y(open, panelRef, onDismiss)` hook into `src/hooks/useModalA11y.ts`, containing the Escape/Tab focus trap, first-focusable auto-focus, body-scroll lock, and opener-focus restore that were previously copy-pasted verbatim (down to the shared `FOCUSABLE` selector constant) between `Dialog.tsx` and `StatusSheet.tsx`. Both components now call the hook and render `handleKeyDown` on their panel; `StatusSheet.tsx`'s doc comment (which already claimed to reuse "every bit of Dialog.tsx's a11y machinery") is now literally true.

This refactor required updating `src/guards/historyScreenState.test.ts`, a pre-existing source-scan guard that string-matched `Escape`/`document.body.style.overflow`/`openerRef` literally inside `StatusSheet.tsx`'s own text — those literals correctly moved out of `StatusSheet.tsx` into the shared hook. Updated the guard to: (1) assert `StatusSheet.tsx` and `Dialog.tsx` both delegate via `useModalA11y(...)` rather than reimplementing the logic, (2) assert the shared hook file itself contains the Escape/scroll-lock/opener-restore mechanics, and (3) assert neither component reimplements them inline (preventing a future re-duplication regression). Verified with the targeted guard suite (20/20 passing), the full suite (527/527 passing), `tsc --noEmit`, `eslint`, and a full `npm run build`.

## Skipped Issues

None — all 4 in-scope findings (CR-01, WR-01, WR-02, WR-03) were fixed. (IN-01 and IN-02 are out of scope for this run's `fix_scope: critical_warning`; IN-01's suggested strengthening was nonetheless applied as part of the CR-01 fix per explicit instruction, since it directly closes the same regression class.)

---

_Fixed: 2026-09-13T13:00:38Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
