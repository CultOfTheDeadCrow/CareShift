---
phase: 04-home-screen-app-offline-viewing-year-summary
reviewed: 2026-09-13T00:00:00Z
depth: standard
files_reviewed: 55
files_reviewed_list:
  - index.html
  - package-lock.json
  - package.json
  - public/apple-touch-icon-180x180.png
  - public/maskable-icon-512x512.png
  - public/pwa-192x192.png
  - public/pwa-512x512.png
  - src/App.tsx
  - src/components/ChildForm.module.css
  - src/components/ChildForm.tsx
  - src/components/Dialog.tsx
  - src/components/EntryForm.module.css
  - src/components/EntryForm.tsx
  - src/components/InstallPrompt.module.css
  - src/components/InstallPrompt.test.tsx
  - src/components/InstallPrompt.tsx
  - src/components/OfflineBanner.module.css
  - src/components/OfflineBanner.test.tsx
  - src/components/OfflineBanner.tsx
  - src/components/StatusSheet.module.css
  - src/components/StatusSheet.tsx
  - src/components/Toast.module.css
  - src/components/Toast.test.tsx
  - src/components/Toast.tsx
  - src/components/icons/index.tsx
  - src/guards/offlineMutationGate.test.ts
  - src/guards/pwaManifest.test.ts
  - src/hooks/useOnlineStatus.test.ts
  - src/hooks/useOnlineStatus.ts
  - src/lib/offlineCopy.ts
  - src/lib/queryPersister.test.ts
  - src/lib/queryPersister.ts
  - src/lib/relativeTime.test.ts
  - src/lib/relativeTime.ts
  - src/lib/yearSummary.test.ts
  - src/lib/yearSummary.ts
  - src/main.tsx
  - src/platform/installPrompt.test.ts
  - src/platform/installPrompt.ts
  - src/platform/ios.test.ts
  - src/platform/ios.ts
  - src/platform/pwa.ts
  - src/routes/Children.flows.test.tsx
  - src/routes/Children.module.css
  - src/routes/Children.tsx
  - src/routes/History.flows.test.tsx
  - src/routes/Log.flows.test.tsx
  - src/routes/Log.tsx
  - src/routes/Overview.flows.test.tsx
  - src/routes/Settings.flows.test.tsx
  - src/routes/Settings.tsx
  - src/routes/YearSummary.flows.test.tsx
  - src/routes/YearSummary.module.css
  - src/routes/YearSummary.tsx
  - src/test/setup.ts
  - src/vite-env.d.ts
  - vite.config.ts
findings:
  critical: 1
  warning: 3
  info: 2
  total: 6
status: issues_found
---

# Phase 04: Code Review Report

**Reviewed:** 2026-09-13T00:00:00Z
**Depth:** standard
**Files Reviewed:** 55
**Status:** issues_found

## Summary

This phase adds PWA installability, offline-viewing chrome (offline banner,
install prompts, offline-ready toast), IndexedDB query-cache persistence, and
the Year Summary print/share export. The pure logic modules (`yearSummary.ts`,
`relativeTime.ts`, `offlineCopy.ts`) are well-tested and correct, and the
platform-detection seams (`platform/ios.ts`, `platform/installPrompt.ts`) are
careful about failure modes. No hardcoded secrets, injection sinks, or
dangerous APIs were found.

The one critical finding is a real gap in the "offline mutation gate"
(PWA-03) that this phase itself introduces: the gate is applied inconsistently
across mutation-triggering controls, and because TanStack Query's default
`networkMode: 'online'` *pauses and auto-replays* mutations fired while
offline (rather than rejecting them), the ungated controls can queue a write
that silently fires later on reconnect — which contradicts the project's own
explicit "writes are online-only, offline is read-only" decision that this
same phase's `queryPersister.ts` header goes out of its way to protect
elsewhere. Two further warnings and two info items are noted below.

## Critical Issues

### CR-01: Offline mutation gate (PWA-03) is inconsistently applied — some mutations queue and auto-fire on reconnect while offline

**File:** `src/routes/Log.tsx:429-470`, `src/components/ArchivedSection.tsx:62-69`, `src/routes/Children.tsx:189-196`

**Issue:** This phase's whole premise (PWA-03, `src/lib/offlineCopy.ts`, `src/guards/offlineMutationGate.test.ts`) is that every mutation-triggering control must disable itself and show `OFFLINE_GATE_COPY` while offline, because CLAUDE.md and the ROADMAP explicitly scope writes as online-only ("offline is read-only by product decision" — `src/lib/queryPersister.ts`'s own header comment). `Children.tsx`'s archive-confirm `Dialog` correctly implements this: `confirmDisabled={!online}` plus an inline offline notice (lines 207, 213-217).

However, three other mutation-triggering confirm actions in the same phase do **not** carry any `online`/`confirmDisabled` check at all:

- `src/routes/Log.tsx:429-448` — the **delete-episode** confirm `Dialog` (`onConfirm={confirmDelete}`) has no `confirmDisabled` and no offline notice, unlike the parallel archive dialog in `Children.tsx`.
- `src/routes/Log.tsx:450-470` — the **overlap** ("Save anyway") and **over-limit** ("Save anyway") confirm dialogs, whose `onConfirm` handlers (`confirmOverlap` → `runOverLimitGateThenMutate` → `runMutation`, and `confirmOverLimit` → `runMutation`) fire the real `add`/`edit` mutation, also have no `confirmDisabled`/offline notice. These dialogs can be reached while online, then confirmed after connectivity drops mid-dialog.
- `src/components/ArchivedSection.tsx:62-69` — the **Restore** button for an archived child has no connectivity awareness whatsoever; `Children.tsx` passes it no `online` prop and the component doesn't accept one.

Because the app's `QueryClient` (`src/lib/queryClient.ts`) never overrides `mutations.networkMode` (default `'online'`), calling `.mutate()` while `navigator.onLine` is false does not fail immediately — TanStack Query marks the mutation `isPaused` and **automatically replays it the instant the browser reports back online**, with no further user confirmation. A parent who taps "Delete episode" → "Delete" or "Restore" while offline (both fully reachable and un-gated per the above) will queue a real destructive/data-changing write that fires later, unattended, exactly the "offline write queue" behavior the codebase's own comments say is out of scope. This is also a false negative for `src/guards/offlineMutationGate.test.ts`: that guard only source-scans whether a *file* mentions `useOnlineStatus`/`OFFLINE_GATE_COPY` anywhere, not whether every mutation-triggering control is actually gated — `Log.tsx` passes the guard today because the main `EntryForm` submit button *is* gated, masking that the three dialogs above are not.

**Fix:** Either set `mutations: { networkMode: 'always' }` on the shared `queryClient` so an offline mutation fails immediately instead of queuing (simplest, closes the hole app-wide), and/or gate each of the three controls the same way `Children.tsx` does:
```tsx
// src/routes/Log.tsx — delete dialog
<Dialog
  open={deleteOpen}
  title={DELETE_TITLE}
  confirmLabel={DELETE_CONFIRM}
  cancelLabel={DELETE_CANCEL}
  confirmVariant="destructive"
  confirmInFlight={remove.isPending}
  confirmDisabled={!online}
  onConfirm={confirmDelete}
  onCancel={closeDelete}
>
  {editingEntry ? `...` : null}
  {!online ? (
    <p className={styles.offlineNotice}>{OFFLINE_GATE_COPY}</p>
  ) : remove.isError ? (
    <span className={styles.dialogError}>{DELETE_FAILED}</span>
  ) : null}
</Dialog>
```
and similarly add `confirmDisabled={!online}` to the overlap/over-limit dialogs, and add an `online`/`restoreDisabled` prop to `ArchivedSection`'s restore button. Also strengthen `offlineMutationGate.test.ts` to assert per-control coverage (e.g. every `Dialog` with a mutation-firing `onConfirm` in a gated file also sets `confirmDisabled`), not just file-level string presence.

## Warnings

### WR-01: Year Summary print output can leak transient toasts into the printed/PDF document

**File:** `src/components/Toast.tsx:39-44`, `src/routes/YearSummary.module.css:105-120`

**Issue:** `YearSummary.module.css`'s `@media print` block deliberately hides everything carrying `data-role="app-banner"` (used by `OfflineBanner`/`InstallPrompt`) plus the bottom nav, so that only the title and per-child tables print (EXP-02's stated goal). `Toast` (`src/components/Toast.tsx`) is a `position: fixed`, `z-index: 60` element mounted at `App.tsx`'s shell level — the same DOM layer as the banners — but it carries no `data-role="app-banner"` attribute and `Toast.module.css` has no `@media print` rule at all. Two real toasts can appear on `/summary`: the "This app works offline now." one-time toast (`App.tsx:45-47`) and the "Copied — paste into Mail or Notes." toast fired by `YearSummary.tsx`'s Share fallback (`handleShare`, up to 4s visible). If a parent clicks Share then immediately clicks "Print / Save as PDF" (or the offline-ready toast happens to still be visible when they print), the toast renders on top of the printed/PDF Krankenkasse document.

**Fix:** Add the same print-hiding hook to `Toast`:
```tsx
<div className={styles.toast} data-role="app-banner" role="status" aria-live="polite" onClick={handleClick}>
```
(it already reuses the exact selector `YearSummary.module.css` hides), or add a dedicated `@media print { .toast { display: none; } }` rule to `Toast.module.css`.

### WR-02: `queryPersister.ts` casts the storage adapter to the wrong, unrelated type

**File:** `src/lib/queryPersister.ts:41-47`

**Issue:** `createAsyncStoragePersister`'s `storage` option is typed `AsyncStorage<string> | undefined | null` (see `@tanstack/query-persist-client-core`'s `createPersister.d.ts`), an interface with async `getItem`/`setItem`/`removeItem`. The code instead casts the `idb-keyval` adapter object `as unknown as Storage` — `Storage` is the synchronous browser Web Storage DOM interface (`localStorage`/`sessionStorage`), which is a completely different, unrelated shape (sync return types, plus `length`/`key`/`clear` members) from what's actually required. The object literal already **structurally satisfies** `AsyncStorage<string>` without any cast (idb-keyval's `get`/`set`/`del` return `Promise<...>`, which is assignable to the `MaybePromise<...>` members `AsyncStorage` expects), so the double-cast through `unknown` doesn't even work around a real type conflict — it just silently discards TypeScript's ability to catch a future shape mismatch (e.g. a typo'd method name or wrong argument order) precisely in the file whose whole header comment is about being rigorous concerning storage-adapter synchronicity.

**Fix:** Drop the cast or point it at the correct type:
```ts
import type { AsyncStorage } from '@tanstack/query-persist-client-core';

export const idbPersister = createAsyncStoragePersister({
  storage: {
    getItem: (key: string) => get(key),
    setItem: (key: string, value: string) => set(key, value),
    removeItem: (key: string) => del(key),
  } satisfies AsyncStorage<string>,
  key: 'careshift-query-cache',
});
```

### WR-03: Focus-trap/body-scroll-lock logic is duplicated verbatim between `Dialog.tsx` and `StatusSheet.tsx`

**File:** `src/components/Dialog.tsx:48-94`, `src/components/StatusSheet.tsx:64-110`

**Issue:** The `handleKeyDown` Escape/Tab-trap callback and the mount/unmount `useEffect` (opener-focus capture, first-focusable auto-focus, `document.body.style.overflow` lock/restore, opener-focus restore) are copy-pasted identically (down to the `FOCUSABLE` selector constant) between `Dialog.tsx` and `StatusSheet.tsx`. `StatusSheet.tsx`'s own doc comment even says it "reuses every bit of Dialog.tsx's a11y machinery" — but the code itself duplicates rather than shares it. Any future fix to the focus trap (e.g. a browser quirk) now has two call sites to remember to update, and they can already drift silently (e.g. `Dialog` computes `bodyId`/`aria-describedby`, `StatusSheet` doesn't).

**Fix:** Extract a shared `useModalA11y(open, panelRef, onDismiss)` hook (or a `<ModalShell>` wrapper) that both `Dialog` and `StatusSheet` call, returning `{ handleKeyDown }` and performing the focus/scroll-lock effect once.

## Info

### IN-01: `offlineMutationGate.test.ts` only proves string presence, not per-control coverage

**File:** `src/guards/offlineMutationGate.test.ts:52-59`

**Issue:** The guard's own comment claims "a screen can never ship a mutation control that silently skips the gate," but the assertion (`expect(code).toMatch(/useOnlineStatus/)` / `OFFLINE_GATE_COPY`) is satisfied the moment *any* control in the file is gated — CR-01 demonstrates the false sense of safety this produces (`Log.tsx` passes today despite three ungated mutation-firing confirm dialogs).

**Fix:** See CR-01's suggested strengthening (assert per-`Dialog`/per-button coverage, e.g. by pairing each `onConfirm={...mutate...}` occurrence with a `confirmDisabled={!online}` on the same JSX element, or listing gated *controls* rather than gated *files*).

### IN-02: Inconsistent handling of the `promptInstall()` promise between call sites

**File:** `src/routes/Settings.tsx:349` vs `src/components/InstallPrompt.tsx:66-72`

**Issue:** `InstallPrompt.tsx`'s `handleInstall` is an `async` function that `await`s `promptInstall()` before marking the banner dismissed. `Settings.tsx`'s `InstallAppSection` instead does `onClick={() => promptInstall()}`, a fire-and-forget call whose resolution is never observed. Functionally harmless today (`promptInstall` never throws and Settings doesn't need to react to the outcome), but it's an avoidable floating promise and a style inconsistency between two call sites of the same function introduced in the same phase.

**Fix:** `onClick={() => { void promptInstall(); }}` (or await it, even if unused) to make the intentional fire-and-forget explicit.

---

_Reviewed: 2026-09-13T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
