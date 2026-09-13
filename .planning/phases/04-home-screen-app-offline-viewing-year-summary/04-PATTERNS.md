# Phase 4: Home-Screen App, Offline Viewing & Year Summary - Pattern Map

**Mapped:** 2026-09-13
**Files analyzed:** 19 (new/modified, per CONTEXT.md / RESEARCH.md / UI-SPEC.md)
**Analogs found:** 17 / 19 (2 are pure config/build files with no code analog — see No Analog Found)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/platform/ios.ts` | utility | transform (UA/env detection) | `src/platform/env.ts` | exact (same seam, same "throw-free typed detection" shape as `prefs.ts`) |
| `src/platform/installPrompt.ts` | utility | event-driven (module-singleton listener) | `src/lib/queryClient.ts` (module-level singleton + listener wiring) | role-match |
| `src/platform/pwa.ts` | utility/provider | event-driven | `src/platform/prefs.ts` (browser-API wrapper, silent-degrade contract) | role-match |
| `src/hooks/useOnlineStatus.ts` | hook | event-driven | `src/routes/Login.tsx` `classifyError`'s `navigator.onLine` check + `src/hooks/useSession.ts` (hook shape) | exact (explicitly named in CONTEXT.md as the pattern to extend) |
| `src/lib/queryPersister.ts` | service/config | file-I/O (IndexedDB) | `src/lib/queryClient.ts` | role-match |
| `src/lib/relativeTime.ts` | utility | transform | `src/lib/entryDisplay.ts` (`dmy`/date-formatting helpers) | role-match |
| `src/lib/yearSummary.ts` | utility (pure fn) | transform | `src/lib/historyFilter.ts` | exact (RESEARCH names this analog directly) |
| `src/lib/yearSummary.test.ts` | test | transform | `src/lib/historyFilter.test.ts` / `src/lib/entryDisplay.test.ts` | exact |
| `src/components/OfflineBanner.tsx` | component | request-response (derived, read-only state) | `src/components/ErrorCard.tsx` (status/live-region shape) + `src/routes/Login.tsx` (online/offline classification) | role-match |
| `src/components/InstallPrompt.tsx` | component | event-driven | `src/components/ErrorCard.tsx` (dismissible-banner-with-action shape) | role-match |
| `src/components/Toast.tsx` | component | event-driven (timed auto-dismiss) | `src/components/ErrorCard.tsx` | exact (UI-SPEC states "visual shape copies ErrorCard exactly, recoloured") |
| `src/components/icons/index.tsx` (add `OfflineIcon`, `Share`) | component (icon) | transform | itself, existing glyphs (`ChevronLeft` etc.) | exact |
| `src/routes/YearSummary.tsx` | component/route | request-response (read cached data + print/share) | `src/routes/Overview.tsx` | exact (loading/error/empty pattern, multi-query composition) |
| `src/routes/YearSummary.flows.test.tsx` | test | request-response | `src/routes/Overview.flows.test.tsx` | exact |
| `src/routes/Settings.tsx` (add "Install app" + "Year summary" sections) | route (modified) | CRUD/request-response | itself — `YearlyLimitsSection` in the same file | exact (extend existing pattern in place) |
| `src/App.tsx` (mount `OfflineBanner`/`InstallPrompt`) | provider/shell (modified) | event-driven | itself — `RequireSession` shell composition | exact |
| `src/main.tsx` (wrap with `PersistQueryClientProvider`) | provider (modified) | file-I/O | itself | exact |
| `vite.config.ts` (add `VitePWA(...)`) | config | build-time | itself | n/a — config file, no code analog needed |
| `src/guards/pwaManifest.test.ts` | test (guard) | file-I/O (reads `dist/`) | `src/guards/noThirdPartyAssets.test.ts` | exact |
| `src/hooks/useOnlineStatus.test.ts` | test | event-driven | `src/platform/prefs.test.ts` | role-match |

## Pattern Assignments

### `src/hooks/useOnlineStatus.ts` (hook, event-driven)

**Analog:** `src/routes/Login.tsx` (lines 30-43) — the ONLY existing `navigator.onLine` usage in the codebase; CONTEXT.md/RESEARCH.md explicitly mandate extending this, not re-inventing it.

**Existing pattern to extend** (`src/routes/Login.tsx:30-43`):
```typescript
function classifyError(err: unknown): ErrorKind {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  const status =
    err && typeof err === 'object' && 'status' in err
      ? (err as { status?: number }).status
      : undefined;
  if (status === 429) return 'rateLimited';
  if (status === undefined || status === 0) return 'offline';
  return 'wrong';
}
```

**Target shape (from RESEARCH.md Pattern 3 — copy verbatim, this is the intended new file):**
```typescript
// src/hooks/useOnlineStatus.ts
import { useEffect, useState } from 'react';

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}
```

**Doc-comment convention to match** — every existing hook/lib file opens with a 2-4 line comment naming the requirement ID(s) it satisfies and the decision it follows (see `useSession.ts`, `historyFilter.ts`). Follow that exactly, citing D-01/D-03/PWA-03.

---

### `src/platform/ios.ts` (utility, transform)

**Analog:** `src/platform/env.ts` (fail-fast/throw-free typed detection) and `src/platform/prefs.ts` (silent-degrade contract, doc-comment convention).

**Imports/doc-comment convention** (`src/platform/env.ts:1-7`):
```typescript
// Typed, fail-fast access to build-time environment variables (D-06).
//
// Throws a named, actionable error at import time when a required variable
// is absent or malformed, rather than letting an undefined base URL reach
// the network later.
```

**Silent-degrade convention to mirror instead** (`src/platform/prefs.ts:22-29`, since `ios.ts` must never throw — detection failures degrade to `false`):
```typescript
function readKey(key: string): string | null {
  try {
    const value = globalThis.localStorage?.getItem(key);
    return typeof value === 'string' && value.length > 0 ? value : null;
  } catch {
    // Safari private mode and storage-disabled browsers throw on access.
    return null;
  }
}
```

**Core pattern** — use verbatim from RESEARCH.md Code Examples (`isIosSafari`/`isStandalone`), matching the module doc-comment style above:
```typescript
// src/platform/ios.ts
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}
```

---

### `src/platform/installPrompt.ts` (utility, event-driven module singleton)

**Analog:** `src/lib/queryClient.ts` — the codebase's only precedent for a module-level singleton wired to a callback at import time (the `QueryCache({ onError: ... })` construction).

**Pattern to mirror** (`src/lib/queryClient.ts:27-30`):
```typescript
const queryCache = new QueryCache({
  // Safe to reference `queryClient` here: this callback only runs after a query
  // errors, which is always after module construction has completed.
  onError: (error) => handleQueryError(error, queryClient),
});
```

**Core pattern (from RESEARCH.md — copy verbatim, addresses Pitfall 2's "capture before mount" requirement):**
```typescript
// src/platform/installPrompt.ts
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event as BeforeInstallPromptEvent;
});

export function canInstall(): boolean {
  return deferredPrompt !== null;
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  await deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  return outcome;
}
```
Must be imported once, early, from `src/main.tsx` (module side-effect registration), same "import for its side effect" pattern already used for `queryClient`.

---

### `src/lib/yearSummary.ts` (pure fn, transform)

**Analog:** `src/lib/historyFilter.ts` — explicitly the established "no React import, co-located test" pure-fn pattern.

**Imports + doc-comment pattern** (`src/lib/historyFilter.ts:1-9`):
```typescript
// Pure filter + year-option derivation for the History list (LOG-08 / D-17 /
// D-18). No React import, co-located test — the src/lib/childrenViewState.ts
// precedent.
//
// The list order is authoritative from the server sort (`-start_date,id`, plan
// 02-01): filterEntries only ever removes rows, never reorders them, so applying
// a filter can never change which episode is newest.
import type { Entry } from '../api/types';
```

**Reused helpers to import directly, not reimplement** (`src/lib/entryDisplay.ts:36-60`, `src/lib/entryStatus.ts:20-29`):
```typescript
export function dayCount(start: string, end: string): number { /* ... */ }
export const NOTE_OPTIONS: readonly StatusOption<NoteStatus>[] = [ /* ... */ ];
export const SUBMISSION_OPTIONS: readonly StatusOption<SubmissionStatus>[] = [ /* ... */ ];
```

**Core pattern (RESEARCH.md Code Examples — build on this exact shape):**
```typescript
export function buildYearSummary(
  entries: Entry[],
  children: Child[],
  parentNameOf: (parentId: string) => string,
  year: string,
): YearSummaryGroup[] {
  const forYear = entries.filter((e) => e.startDate.slice(0, 4) === year);
  return children.map((child) => {
    const rows = forYear
      .filter((e) => e.childId === child.id)
      .map((e) => ({ /* dateRange via formatDateRange, days via dayCount, ... */ }));
    return { childId: child.id, childName: child.name, rows, totalDays: rows.reduce((s, r) => s + r.days, 0) };
  });
}
```
**Date-math rule (critical, from `entryDisplay.ts:1-5`):** never use `new Date(dateString)` — split `"YYYY-MM-DD"` strings and use `Date.UTC`. `entries.filter(e => e.startDate.slice(0,4) === year)` (string-prefix) already follows this, as does `historyFilter.ts`'s own `startYear`.

**Test analog** (`src/lib/historyFilter.test.ts` / `src/lib/entryDisplay.test.ts`) — run under both plain `npm run test` and `npm run test:tz` (TZ=America/Los_Angeles) since this touches date-derived grouping.

---

### `src/components/OfflineBanner.tsx`, `src/components/InstallPrompt.tsx`, `src/components/Toast.tsx` (components)

**Analog:** `src/components/ErrorCard.tsx` — UI-SPEC states "Toast's visual shape copies ErrorCard exactly, recoloured"; the same live-region + optional-action shape applies to all three new banners.

**Full analog file** (`src/components/ErrorCard.tsx`):
```typescript
import type { ReactNode } from 'react';

import { Button } from './Button';
import styles from './ErrorCard.module.css';

export interface ErrorCardProps {
  children: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorCard({ children, onRetry, retryLabel = 'Retry' }: ErrorCardProps) {
  return (
    <div className={styles.card} role="status" aria-live="polite">
      <p className={styles.message}>{children}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
```

**Pattern to copy:**
- `role="status" aria-live="polite"` wrapper for all three new components (OfflineBanner, InstallPrompt, Toast) — matches UI-SPEC's explicit a11y requirement for each.
- Co-located `Component.module.css`, className assembled via `styles.x` — never inline styles or a class-name utility library.
- Props-optional, no-op-when-not-applicable shape (`onRetry?`) mirrored by `InstallPrompt`'s "renders `null` when not applicable" contract and `OfflineBanner`'s "renders `null` entirely while online."
- Button reuse: `import { Button } from './Button'` with `variant="secondary"`/`variant="primary"` exactly as `ErrorCard` does — do not build a new button-like element for "Install app"/"Dismiss."

**Icon usage pattern** (`src/components/icons/index.tsx:20-46`, apply to `OfflineIcon`/`Share`):
```typescript
function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      width="24" height="24" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={props['aria-label'] ? undefined : true}
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}
export function ChevronLeft(props: IconProps) {
  return <Icon {...props}><path d="M15 5 8 12l7 7" /></Icon>;
}
```
Add `OfflineIcon`/`Share` as new exported functions in this same file, following the identical `Icon` wrapper call shape — do not create a second icon file or import an icon package (D-20).

---

### `src/routes/YearSummary.tsx` (route, request-response)

**Analog:** `src/routes/Overview.tsx` — same multi-query composition (`children`/`parents`/`entries`/`yearConfigs`-style hooks), same `loading`/`failed`/empty-state/retry shape.

**Core pattern to copy** (`src/routes/Overview.tsx:47-76`):
```typescript
export function Overview() {
  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const yearConfigs = useYearConfigs();

  const [selectedYear, setSelectedYear] = useState<string>(currentYear);

  const loading =
    children.isPending || parents.isPending || entries.isPending || yearConfigs.isPending;

  const failed =
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined) ||
    (entries.isError && entries.data === undefined) ||
    (yearConfigs.isError && yearConfigs.data === undefined);

  function retryAll() {
    children.refetch();
    parents.refetch();
    entries.refetch();
    yearConfigs.refetch();
  }
  // ...
}
```
Apply this exact `loading`/`failed`/`retryAll` shape to `YearSummary.tsx` (using `children`/`entries`/`parents` — no `yearConfigs` needed since year summary doesn't touch limits). The `failed` condition (`isError && data === undefined`) is the correct "no cached data at all" gate UI-SPEC's Year Summary "Load-failure state" describes — reuse it verbatim rather than inventing a different offline-vs-error distinction.

**Error/empty copy pattern** (`Overview.tsx:22-30`) — module-level `const` copy strings (`LOAD_FAILED`, `EMPTY_HEADING`, `EMPTY_BODY`) declared above the component, matching UI-SPEC's verbatim copy contract; do the same for `YearSummary.tsx`'s `COULD_NOT_LOAD`/`EMPTY_HEADING`/`EMPTY_BODY` strings.

**`ErrorCard` usage for the load-failure state:**
```tsx
<ErrorCard onRetry={retryAll}>{LOAD_FAILED}</ErrorCard>
```

---

### `src/routes/Settings.tsx` (modified — add two new sections)

**Analog:** itself — `YearlyLimitsSection` (lines 33-192) is the established "section as its own function component, mounted inside the page" pattern. `InstallAppSection` and `YearSummarySection` should follow the same shape: a private function component per section, module-level copy constants, `<section className={styles.section}><h2 className={styles.sectionHeading}>...</h2>...</section>` wrapper.

**Structural pattern to copy** (`src/routes/Settings.tsx:33-40, 122-127`):
```typescript
function YearlyLimitsSection() {
  // ...
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>Yearly limits</h2>
      <YearSwitcher year={selectedYear} availableYears={availableYears} onChange={handleYearChange} />
      {/* ... */}
    </section>
  );
}
```
`YearSummarySection` reuses `YearSwitcher` exactly as `YearlyLimitsSection` does — same component, independent local state (per UI-SPEC: "independent local state, defaults to the current year").

---

### `src/App.tsx` (modified — mount `OfflineBanner`/`InstallPrompt`)

**Analog:** itself — `RequireSession`'s shell composition is the mount point.

**Pattern to extend** (`src/App.tsx:19-35`):
```tsx
function RequireSession() {
  const { data: session, isPending } = useSession();
  if (isPending) return <SplashScreen />;
  if (!session) return <Navigate to="/login" replace />;
  return (
    <div className={styles.shell}>
      <div className={styles.content}>
        <Outlet />
      </div>
      <BottomNav />
    </div>
  );
}
```
Mount `<OfflineBanner />` and `<InstallPrompt />` immediately above `<div className={styles.content}>` (sticky-top, per UI-SPEC "above `.content`"), both self-contained/no-prop components exactly like `<BottomNav />` is mounted with no props.

---

### `src/main.tsx` (modified — persistence wiring) and `src/lib/queryPersister.ts`

**Analog:** `src/lib/queryClient.ts` — its own doc comment: "Phase 4 layers cache persistence on top of this for offline viewing." This is the designated integration point, not a new client.

**Existing file to wrap, not replace** (`src/lib/queryClient.ts:33-38`):
```typescript
export const queryClient = new QueryClient({
  // ... existing options unchanged
});
```

**New persister (RESEARCH.md Pattern 2 — copy verbatim):**
```typescript
// src/lib/queryPersister.ts
import { get, set, del } from 'idb-keyval';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

export const idbPersister = createSyncStoragePersister({
  storage: {
    getItem: (key: string) => get(key),
    setItem: (key: string, value: string) => set(key, value),
    removeItem: (key: string) => del(key),
  } as unknown as Storage,
  key: 'careshift-query-cache',
});
```
`main.tsx` replaces the bare `<QueryClientProvider client={queryClient}>` with `<PersistQueryClientProvider client={queryClient} persistOptions={{ persister: idbPersister, maxAge: Infinity }}>` — read `src/main.tsx` directly before editing (not excerpted here; not read in this pass) to confirm the exact current provider nesting order (e.g. relative to `RouterProvider`/`StrictMode`).

**Open question to resolve during planning (per RESEARCH.md Open Question 1):** read `src/api/auth.ts`'s `Session` type before wiring persistence — if it contains a raw token, scope the persister with `dehydrateOptions: { shouldDehydrateQuery: (query) => query.queryKey[0] !== 'session' }` (the `sessionQueryKey` export from `src/hooks/useSession.ts` is the key to exclude).

---

### `src/guards/pwaManifest.test.ts` (guard test)

**Analog:** `src/guards/noThirdPartyAssets.test.ts` — same "read built `dist/` output, assert on its contents, no-op if `dist/` doesn't exist yet" shape.

**Pattern to copy** (`src/guards/noThirdPartyAssets.test.ts:80-90, 103-110`):
```typescript
const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

describe('no third-party asset URLs (D-20)', () => {
  it('built dist/ assets reference no third-party resource tag ...', () => {
    const distDir = path.join(REPO_ROOT, 'dist');
    const files = findAssetFiles(distDir);
    if (files.length === 0) {
      // dist/ only exists after `npm run build`; no-op, not a false pass.
      return;
    }
    // ... assertions
  });
});
```
Apply identically to `pwaManifest.test.ts`: read `dist/manifest.webmanifest` (JSON.parse, assert `name`/`icons` incl. `purpose: 'maskable'`/`display: 'standalone'`/`start_url`) and grep the generated `dist/sw.js` for a `NetworkFirst`-style runtime-caching string, with the same "no-op if `dist/` doesn't exist" guard for environments that haven't run `npm run build`.

## Shared Patterns

### Doc-comment / requirement-ID header convention
**Source:** every existing `src/lib/*.ts`, `src/hooks/*.ts`, `src/platform/*.ts` file (see `historyFilter.ts:1-6`, `useSession.ts:8-19`, `env.ts:1-5`).
**Apply to:** every new file in this phase.
```typescript
// One-paragraph statement of what this file is and which requirement ID(s)
// (e.g. D-01/D-03, PWA-03, EXP-01) it satisfies, plus any non-obvious
// constraint the implementer must not violate.
```

### "Renders null when not applicable" component contract
**Source:** implied by `ErrorCard`'s `onRetry?` optional-prop pattern and explicit in UI-SPEC for `OfflineBanner`/`InstallPrompt` ("Renders `null` entirely while online" / "Renders `null` when: already installed, no eligible platform detected, or previously dismissed").
**Apply to:** `OfflineBanner.tsx`, `InstallPrompt.tsx` — no wrapping conditional at the call site in `App.tsx`; the component itself owns its own visibility logic, exactly as `BottomNav` and other self-contained mount-once components do.

### CSS Modules, co-located, token-only
**Source:** `src/components/ErrorCard.module.css`, `Button.module.css`, and every other component in `src/components/`.
**Apply to:** all new components (`OfflineBanner.module.css`, `InstallPrompt.module.css`, `Toast.module.css`) — consume `var(--space-*)`, `var(--color-*)` tokens from `src/styles/tokens.css` exclusively; zero hardcoded hex/px-for-spacing values (per UI-SPEC "Zero new colour hues").

### Pure lib fn + co-located test, no React import
**Source:** `src/lib/historyFilter.ts` + `src/lib/historyFilter.test.ts`, `src/lib/entryDisplay.ts` + `src/lib/entryDisplay.test.ts`.
**Apply to:** `src/lib/yearSummary.ts`, `src/lib/relativeTime.ts` — plain functions, typed against `src/api/types.ts` unions, tested with both `npm run test` and `npm run test:tz`.

### Browser-only API isolation in `platform/`
**Source:** `src/platform/env.ts`, `src/platform/prefs.ts` (explicit doc comment: "Lives in the platform/ seam because it is the only code in the app that touches browser storage").
**Apply to:** `src/platform/ios.ts`, `src/platform/installPrompt.ts`, `src/platform/pwa.ts` — no component or hook directly calls `navigator.userAgent`, `beforeinstallprompt`, or `virtual:pwa-register`; they all go through this seam, matching CLAUDE.md's "isolate browser-only APIs behind a `platform/` module" constraint.

### Route-level flow test structure
**Source:** `src/routes/Overview.flows.test.tsx` — `vi.hoisted` mock map at the `src/api/` seam, wrapped in a real `QueryClientProvider` + `MemoryRouter`, never mocking hooks directly.
**Apply to:** `src/routes/YearSummary.flows.test.tsx` — mock `src/api/entries.ts`/`children.ts`/`config.ts` the same way, not `useEntries`/`useChildren` hooks themselves.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `vite.config.ts` (VitePWA plugin block) | config | build-time | No existing plugin-config precedent in this file beyond `react()`; use RESEARCH.md's Pattern 1 code example directly (official `vite-pwa-org` docs), not a codebase analog |
| `src/platform/pwa.ts` (onOfflineReady/update wiring via `virtual:pwa-register/react`) | utility/provider | event-driven | No existing file wraps a virtual Vite module; closest structural analog is `prefs.ts`'s "wrap a browser API, degrade silently" shape (cited above) but the `useRegisterSW` call itself has no in-repo precedent — follow RESEARCH.md's official-docs-cited usage of `virtual:pwa-register/react` |

## Metadata

**Analog search scope:** `src/routes/`, `src/components/`, `src/lib/`, `src/hooks/`, `src/platform/`, `src/guards/`, root config files (`vite.config.ts`, `package.json`)
**Files scanned:** ~45 (all existing `.tsx`/`.ts` under `src/`, plus `vite.config.ts`, `package.json`, `index.html`)
**Pattern extraction date:** 2026-09-13
