# Phase 4: Home-Screen App, Offline Viewing & Year Summary - Research

**Researched:** 2026-09-13
**Domain:** Progressive Web App packaging (installability, offline read caching, silent update rollout) + client-side year-summary export, on top of an existing React 19 / Vite 8 / PocketBase SPA
**Confidence:** MEDIUM-HIGH (PWA mechanics are well-documented/official-source-backed; the iOS-standalone print/share/download interaction is corroborated across multiple independent reports but not a single canonical Apple source — see Common Pitfalls)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Offline & staleness indicator**
- **D-01:** A persistent top banner, shown app-wide on every screen while `navigator.onLine` is `false` — not a smaller per-screen note confined to Overview/History. Reuses/extends the `navigator.onLine` + status-mapping pattern already in `src/routes/Login.tsx`.
- **D-02:** Banner text is relative ("Last synced 4 minutes ago") by default, with the exact date/time available on tap (title attribute / tooltip / tap-to-reveal) — not always-exact-timestamp.
- **D-03:** The banner is a pure function of connectivity state — it disappears the instant `navigator.onLine` flips back to `true`. No "back online, refreshing…" transition toast; no flapping-transition logic to build or test.

**Update rollout behavior**
- **D-04:** `vite-plugin-pwa` with `registerType: 'autoUpdate'` — the service worker swaps in a newly deployed build silently on next open/foreground. No "new version available" modal, no user-facing update prompt at all, matching CLAUDE.md's explicit guidance for a 2-person utility app.
- **D-05:** `onOfflineReady()` fires a one-time "works offline now" toast right after the very first successful precache (first install only) — kept deliberately as the one exception to "no update-related UI," since it's a one-time confidence signal rather than a recurring interruption.

**Install prompt UX**
- **D-06:** Android/desktop Chrome: a custom "Add to home screen" button/CTA that captures `beforeinstallprompt` — not a bare reliance on the browser's own (easy-to-miss, inconsistent) native install affordance.
- **D-07:** iOS Safari has no `beforeinstallprompt` at all (confirmed: no install API exists on iOS regardless of approach), so it gets a **different** mechanism — a one-time dismissible instructional banner ("tap Share → Add to Home Screen") shown on first visit when iOS Safari + not-already-standalone is detected. This is the platform split: Android/desktop gets a real programmatic install button, iOS gets an instructional banner, because iOS structurally cannot support the former.
- **D-08:** Both the Android/desktop button and the iOS instructional hint stay permanently reachable from Settings after their initial banner/prompt is dismissed — dismissing once must never mean "gone forever." A parent who dismissed by accident (or wants to install later) always has an in-app way back.

### Claude's Discretion
- Exact banner/button visual placement and styling within the existing app-shell/Settings layout (follow the established `01-UI-SPEC.md`/`03-UI-SPEC.md` design-token conventions — spacing scale, two type weights, the reserved accent/destructive colors).
- Exact relative-time formatting library/approach for "Last synced X ago" (CONTEXT.md notes date-fns as "already the project's date library per CLAUDE.md's stack" — **this research found that claim to be inaccurate; see Assumptions Log A1**).
- Year-summary export format (EXP-01/02) — deferred to this research to propose an approach (in-browser printable view vs. downloaded file vs. Web Share API), grounded in what's technically simplest given the existing entry/status data model, with a checkpoint back to the user only if trade-offs are genuinely close. **This research found the trade-offs are NOT close — see the Export Format Recommendation below. No checkpoint needed.**

### Deferred Ideas (OUT OF SCOPE)
- **Year-summary export format** was deferred from the discuss-phase session only in the sense of "not discussed live" — it is IN scope for this phase (EXP-01/EXP-02) and this research resolves it (see below), it is not a v2 idea.
- No other items were deferred.

</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PWA-01 | The app can be installed to a phone home screen with an icon and name | `vite-plugin-pwa` manifest generation (Standard Stack, Code Examples); Android via `beforeinstallprompt` custom button (D-06); iOS via instructional banner (D-07) — no install API exists there |
| PWA-02 | When offline, the app opens and shows the last-synced data read-only | `@tanstack/react-query-persist-client` + `@tanstack/query-sync-storage-persister` + `idb-keyval` persisting the existing single `queryClient` (Architecture Patterns, Code Examples); Workbox `generateSW` app-shell precache for the JS/CSS/HTML shell itself |
| PWA-03 | When offline, actions that change data are disabled with a clear "you're offline" message | A shared `useOnlineStatus()` hook (extends the `Login.tsx` pattern) gates every mutation-triggering control app-wide; Don't Hand-Roll section covers why this must be a single hook, not per-screen checks |
| PWA-04 | After a new version is deployed, an installed app picks it up without a stale shell | `registerType: 'autoUpdate'` + the network-first-for-navigation Workbox `runtimeCaching` pattern (Common Pitfalls Pitfall 1 — the single most important config decision in this phase) |
| EXP-01 | User can produce a per-child summary for a chosen year listing each claimed episode with its dates, day count, parent, and both paperwork statuses | A new pure grouping helper reusing `dayCount`/`formatDateRange` (`src/lib/entryDisplay.ts`) and `NOTE_OPTIONS`/`SUBMISSION_OPTIONS` badge labels (`src/lib/entryStatus.ts`) — no new data model, no new API call |
| EXP-02 | The summary can be saved or shared from the device (e.g. printable view or file) | **Recommended: in-page `@media print` view + `window.print()`, with `navigator.share()` (text) as the guaranteed-everywhere fallback** — see Export Format Recommendation and Common Pitfalls Pitfall 4 |

</phase_requirements>

## Project Constraints (from CLAUDE.md)

CLAUDE.md is the checked-in project instruction file and its PWA-mechanics section (`vite-plugin-pwa`, `registerType: 'autoUpdate'`, `navigateFallback: '/index.html'`, the two-layer offline-viewing approach, no hand-written service worker, no offline-write sync engine) is directly authoritative for this phase and matches what this research independently verified against official `vite-pwa-org` docs.

**However, three CLAUDE.md stack claims are stale relative to the actual codebase and to PROJECT.md's own superseding decisions log, and the planner MUST follow the codebase/PROJECT.md, not CLAUDE.md, on these three points:**

| CLAUDE.md says | Actually true (verified) | Source |
|-----------------|---------------------------|--------|
| Backend: Supabase (Postgres + Auth) | Backend is **self-hosted PocketBase** on the user's Hetzner VPS — Supabase/Appwrite Cloud were both rejected over US CLOUD Act jurisdiction | `.planning/PROJECT.md` Key Decisions (superseded Appwrite Cloud, 2026-08-28); `package.json` lists `pocketbase` not `@supabase/supabase-js` [VERIFIED: package.json] |
| Hosting: Cloudflare Pages | Frontend is served **same-origin** from PocketBase's `pb_public/` on the same VPS — no CDN/static-host tier exists or is planned | `.planning/PROJECT.md` line 109: "Frontend served from PocketBase `pb_public/` on the same Hetzner VPS — supersedes Cloudflare Pages (2026-09-08)" |
| date-fns is "already the project's date library" | **date-fns is not an installed dependency at all.** The codebase's own convention (`src/lib/entryDisplay.ts`) is to hand-roll date math on `"YYYY-MM-DD"` strings specifically to avoid `Date`-object timezone bugs | `package.json` dependencies list [VERIFIED: package.json] — see Assumptions Log A1 |

None of these three divergences change the PWA-specific guidance this phase relies on (manifest, service worker, offline caching, install-prompt handling are all backend- and hosting-agnostic), but they matter for two concrete things this phase touches: (1) the manifest's `start_url`/`scope` and service-worker registration are same-origin root paths with no cross-origin CORS concern, because everything — API and SPA — is served from one PocketBase origin; (2) do not add `@supabase/supabase-js` or `date-fns` on the strength of CLAUDE.md alone.

**Other CLAUDE.md directives that DO apply directly and are enforced by this research:**
- No hand-written service worker — use `vite-plugin-pwa` / Workbox `generateSW` exclusively.
- No PouchDB/RxDB/mutation-queue sync engine — offline is read-only by design (PROJECT.md, ROADMAP.md Phase 4 notes).
- `registerType: 'autoUpdate'`, no "new version available" modal (matches D-04/D-05 exactly).
- iOS Safari has no install API — detect iOS Safari + not-standalone, show explicit instructions (matches D-07 exactly).

## Summary

Phase 4 adds three independent capabilities on top of an already-complete, well-tested SPA: (1) PWA installability and a silently self-updating service worker, (2) an offline-viewing layer built from cache persistence plus an app-wide "you're offline" gate, and (3) a client-side year-summary export. None of these require a new backend call shape or a new data model — `src/api/entries.ts`, `src/lib/entryStatus.ts`, and `src/lib/entryDisplay.ts` already expose everything EXP-01 needs, and `src/lib/queryClient.ts` already has a doc comment naming itself as this phase's integration point.

The single highest-risk technical decision in this phase is **not** the manifest or the persist-client wiring — both are copy-paste-grade, official-docs-backed configuration. It is getting Workbox's `generateSW` strategy to serve `index.html` **network-first** while still precaching it for the true-offline case, because `generateSW`'s default `navigateFallback` behavior serves the precached (i.e., last-deployed-at-install-time) shell cache-first, which is exactly the "stranded on an old build forever" failure ROADMAP.md's Phase 4 notes call out by name. The fix is a `workbox.runtimeCaching` entry with a `NetworkFirst` handler matched on `request.mode === 'navigate'`, layered on top of (not instead of) the normal precache manifest.

The second-highest risk is iOS-specific and affects EXP-02 directly: `window.print()` and blob-URL `<a download>` are both documented as unreliable specifically inside an iOS **standalone** (added-to-home-screen) web app — the exact mode this phase's own success criteria require testing in — even though both work fine in a plain Safari tab. Given the phase already mandates real-iPhone testing, the recommended export mechanism (in-page printable view via `window.print()`) must be verified on the real device **in standalone mode, not just in Safari**, with `navigator.share()` (text-only — Web Share API file support is unconditionally absent on iOS Safari) as a fallback that MDN itself recommends specifically for standalone-display PWAs.

**Primary recommendation:** Layer `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`, a `NetworkFirst` runtime-caching rule for navigation requests) + `@tanstack/react-query-persist-client`/`@tanstack/query-sync-storage-persister`/`idb-keyval` (persisting the existing single `queryClient`) + a shared `useOnlineStatus()` hook (extending `Login.tsx`'s pattern) for PWA-01..04; for EXP-01/02, build a dedicated print-styled year-summary view reusing existing display helpers, triggered by `window.print()` with a `navigator.share()` text fallback — add zero new dependencies for export, and no PDF/CSV generation library.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Manifest / installability (PWA-01) | Browser / Client (build-time asset generation via Vite plugin) | — | Purely a static manifest + icons served same-origin; no server involvement |
| Service worker / update rollout (PWA-04) | Browser / Client | API / Backend (serves the revisioned build output as static files from `pb_public/`) | The SW logic runs entirely client-side; the backend's only role is serving fresh, hash-named assets on each deploy |
| Offline data cache (PWA-02) | Browser / Client (IndexedDB via `idb-keyval`, TanStack Query persist) | — | No CDN/edge-cache tier exists in this stack (same-origin PocketBase hosting); persistence is 100% client-side |
| Offline mutation gate (PWA-03) | Browser / Client | — | `navigator.onLine` is a browser API; no backend enforcement exists or is needed (writes are simply not attempted while offline) |
| Install-prompt capture & iOS hint (PWA-01) | Browser / Client | — | `beforeinstallprompt` and iOS UA/standalone detection are both client-only browser APIs |
| Year-summary data assembly (EXP-01) | Browser / Client | — | All source data (`entries`, `children`, `parents`) is already fetched into the client cache by existing hooks; grouping/formatting is pure client-side computation, no new endpoint |
| Year-summary save/share (EXP-02) | Browser / Client | — | `window.print()` and `navigator.share()` are both client-only browser APIs; no server round-trip |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vite-plugin-pwa | 1.3.0 [VERIFIED: npm registry, `npm view vite-plugin-pwa version`] | Generates `manifest.webmanifest`, precaches the app shell via Workbox `generateSW`, exposes `virtual:pwa-register/react`'s `useRegisterSW` for `onOfflineReady`/update handling | The de-facto Vite PWA plugin (3.4M weekly downloads); peer-compatible with the installed `vite@^8.2.2` (peerDependency range `^3.1.0 \|\| ^4.0.0 \|\| ^5.0.0 \|\| ^6.0.0 \|\| ^7.0.0 \|\| ^8.0.0`) [VERIFIED: npm registry, `npm view vite-plugin-pwa peerDependencies`] |
| @tanstack/react-query-persist-client | 5.102.8 [VERIFIED: npm registry — pinned to the exact version of the already-installed `@tanstack/react-query@^5.102.8`, `npm view @tanstack/react-query-persist-client version`] | `persistQueryClient` — restores/persists the app's single `QueryClient` cache | Official TanStack monorepo sibling package to the already-installed `@tanstack/react-query`; must be version-locked to the same release line |
| @tanstack/query-sync-storage-persister | 5.102.8 [VERIFIED: npm registry] | The synchronous-storage-shaped persister adapter `persistQueryClient` expects | Official TanStack package; despite its "sync" name it accepts any storage object exposing `getItem`/`setItem`/`removeItem`, which is how `idb-keyval` is wired in below |
| idb-keyval | 6.3.0 [VERIFIED: npm registry] | Minimal IndexedDB key-value wrapper used as the persister's storage backend | ~600 byte, zero-dependency, maintained by a Google Chrome DevRel engineer (Jake Archibald); avoids `localStorage`'s synchronous-blocking + ~5MB ceiling for the offline cache |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @vite-pwa/assets-generator | 2.0.0 [VERIFIED: npm registry] | CLI that generates the 192px/512px/512px-maskable PNG icon set from one source SVG/PNG | Optional devDependency — only needed if icons are generated programmatically rather than exported by hand from `public/favicon.svg` or a new source image; it is `vite-plugin-pwa`'s own official companion tool (named as its own peerDependency, `^1.0.0`) |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `window.print()` + `@media print` for EXP-02 | `jsPDF` + `html2canvas` client-side PDF generation | Adds a real dependency (~150KB+) for a 2-user app; documented blank-page/pagination bugs on mobile Safari and Chrome; does not avoid the iOS-standalone download-reliability issue this research found (Common Pitfalls Pitfall 4) — it just moves the problem from `window.print()` to a blob download, which has the same class of iOS-standalone flakiness |
| `window.print()` + `navigator.share()` (text) | `navigator.share({ files })` with a generated Blob | iOS Safari's `canShare()` unconditionally returns `false` when `files` is present — this cannot be the cross-platform mechanism given iOS is a hard-required test target |
| Intl.RelativeTimeFormat (built-in) for "Last synced X ago" | `date-fns`'s `formatDistanceToNow` | Adds a dependency CLAUDE.md assumed was already present but isn't (Assumptions Log A1); the codebase's own convention (`entryDisplay.ts`) is to hand-roll date logic rather than pull in a library for one formatting need — `Intl.RelativeTimeFormat` has been supported in Safari since iOS 14 and needs zero install |

**Installation:**
```bash
npm install @tanstack/react-query-persist-client@5.102.8 @tanstack/query-sync-storage-persister@5.102.8 idb-keyval@6.3.0
npm install -D vite-plugin-pwa@1.3.0
# optional, only if generating icons programmatically:
npm install -D @vite-pwa/assets-generator@2.0.0
```

**Version verification:** All four core/supporting versions above were checked live against the npm registry in this research session (`npm view <pkg> version`, `npm view <pkg> time.created`, `npm view <pkg> peerDependencies`) on 2026-09-13. `@tanstack/react-query-persist-client` and `@tanstack/query-sync-storage-persister` must stay pinned to whatever exact `@tanstack/react-query` version is installed — check `npm view @tanstack/react-query version` and match it whenever any of the three is bumped later.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| vite-plugin-pwa | npm | created 2020-08-20 (~6 yrs) | 3.4M/wk | github.com/vite-pwa/vite-plugin-pwa | OK | Approved |
| @tanstack/react-query-persist-client | npm | created 2022-07-18 (~4 yrs) | 2.1M/wk | github.com/TanStack/query | SUS (raw signal: "too-new") | **Approved — false positive.** The legitimacy checker's "too-new" reason keys off the *latest publish* timestamp (2026-08-27, the day the 5.102.8 monorepo release shipped), not package creation. `npm view … time.created` independently confirms 2022-07-18; it is a TanStack-org monorepo sibling to the already-installed, already-trusted `@tanstack/react-query`, released on the identical version/cadence. |
| @tanstack/query-sync-storage-persister | npm | created 2022-07-18 (~4 yrs) | 774K/wk | github.com/TanStack/query | SUS (raw signal: "too-new") | **Approved — false positive**, identical reasoning to the row above. |
| idb-keyval | npm | created 2016-08-11 (~10 yrs) | 6.6M/wk | github.com/jakearchibald/idb-keyval | OK | Approved |
| @vite-pwa/assets-generator | npm | created 2023-06-05 (~3 yrs) | 192K/wk | github.com/vite-pwa/assets-generator | SUS (raw signal: "too-new") | **Approved — false positive**, same "latest publish date, not creation date" artifact; it is `vite-plugin-pwa`'s own declared peerDependency (`^1.0.0`). Optional dependency regardless — only needed if generating icons programmatically. |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** none requiring a `checkpoint:human-verify` — all three `[SUS]` verdicts above were independently investigated via `npm view <pkg> time.created` this session and confirmed to be a false positive of the legitimacy heuristic (it reads the latest version's publish date, not the package's registry-creation date). No package in this list is `[ASSUMED]`; all four were checked directly against the npm registry.

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────── Browser / installed PWA ───────────────────────────────┐
│                                                                                          │
│  App shell load                                                                         │
│    Service Worker (Workbox, generated by vite-plugin-pwa)                              │
│      ├─ navigation request (HTML) ──► NetworkFirst ──► network reachable? ──┐          │
│      │                                                    │ yes             │ no        │
│      │                                                    ▼                 ▼           │
│      │                                            fresh index.html   precached shell    │
│      │                                            (never stale)      (offline fallback) │
│      └─ JS/CSS/asset requests ──► precache (content-hashed, cache-first is safe here)  │
│                                                                                          │
│  React app boots                                                                        │
│    QueryClientProvider (single queryClient, src/lib/queryClient.ts)                    │
│      ├─ persistQueryClient() restores cache from IndexedDB (idb-keyval) on load ──►    │
│      │     renders last-synced entries/children/parents/yearConfigs INSTANTLY,          │
│      │     before any network request resolves                                          │
│      └─ useOnlineStatus() hook (extends Login.tsx's navigator.onLine pattern)          │
│            ├─ true  ──► normal fetch/mutate flow, banner hidden                        │
│            └─ false ──► app-wide top banner ("Last synced Xm ago"); every               │
│                          mutation-triggering control disabled with offline copy         │
│                                                                                          │
│  Install path                                                                            │
│    Android/desktop Chrome: `beforeinstallprompt` captured ──► custom button (Settings + │
│                             first-visit banner) ──► prompt() ──► home screen icon        │
│    iOS Safari: no install API exists ──► UA + standalone detection ──► instructional     │
│                banner ("tap Share → Add to Home Screen", Settings-reachable)             │
│                                                                                          │
│  Year-summary export (EXP-01/02)                                                        │
│    entries (already in cache) ──► group-by-child-for-year (new pure fn) ──►             │
│      print-styled view (@media print) ──► window.print() (primary)                     │
│                                        └─► navigator.share({text}) (fallback,           │
│                                             works in iOS standalone; no files)          │
│                                                                                          │
└──────────────────────────────────────────────────────────────────────────────────────┘
                              │ (all traffic; same-origin, no CORS)
                              ▼
                   PocketBase (Hetzner VPS) — serves pb_public/ (built dist/) + REST API
```

### Recommended Project Structure

```
src/
├── platform/
│   ├── pwa.ts              # NEW — wraps virtual:pwa-register/react's useRegisterSW,
│   │                          exposes onOfflineReady toast + the (rare) update path
│   ├── installPrompt.ts    # NEW — beforeinstallprompt capture (module-level singleton,
│   │                          the event only fires once per page load), exposes
│   │                          canInstall()/promptInstall() to components
│   └── ios.ts               # NEW — isIosSafari() / isStandalone() detection helpers
├── hooks/
│   └── useOnlineStatus.ts  # NEW — the single source of "are we offline" truth,
│                              extends Login.tsx's navigator.onLine + online/offline
│                              event-listener pattern into a reusable hook
├── lib/
│   ├── queryPersister.ts   # NEW — createSyncStoragePersister wired to idb-keyval,
│   │                          persistQueryClient() call site
│   ├── relativeTime.ts     # NEW — Intl.RelativeTimeFormat wrapper for "4 minutes ago"
│   └── yearSummary.ts      # NEW — pure per-child grouping for EXP-01, built on
│                              entryDisplay.ts + entryStatus.ts
├── components/
│   ├── OfflineBanner.tsx   # NEW — D-01/D-02/D-03, app-wide, mounted once in App.tsx
│   ├── InstallPrompt.tsx   # NEW — Android/desktop button + iOS instructional banner (D-06/D-07)
│   └── ...                  # existing components unchanged
├── routes/
│   ├── YearSummary.tsx     # NEW — the print-styled EXP-01/02 view (own route, e.g. /summary)
│   └── ...                  # existing routes unchanged
public/
├── favicon.svg              # existing — source for new PNG icons, or replace with a
│                              dedicated source asset
├── pwa-192x192.png          # NEW
├── pwa-512x512.png          # NEW
└── pwa-maskable-512x512.png # NEW
vite.config.ts               # add VitePWA({...}) plugin
```

### Pattern 1: Network-first navigation, cache-first assets (the PWA-04 fix)

**What:** Precache all build output (hashed JS/CSS filenames make cache-busting automatic and safe to serve cache-first), but force every navigation request (`request.mode === 'navigate'`, i.e. loading `index.html`) through a `NetworkFirst` runtime-caching rule instead of the plugin's default cache-first `navigateFallback`.

**When to use:** Always, for this phase — this is exactly the ROADMAP.md Phase 4 note: "`index.html` is served network-first with a revisioned precache manifest — never cache-first — or installed users are stranded on an old build forever."

**Example:**
```typescript
// Source: vite-pwa-org.netlify.app/workbox/generate-sw (official docs, CITED) +
// vite-pwa-org.netlify.app/guide/auto-update.html (CITED)
// vite.config.ts
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // forces workbox.clientsClaim + workbox.skipWaiting to true
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'CareShift',
        short_name: 'CareShift',
        description: 'Track Kinderkrankentage for both parents',
        theme_color: '#1f6feb',       // --color-accent, src/styles/tokens.css
        background_color: '#f4f6f8',  // --color-canvas, src/styles/tokens.css
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache everything Vite builds (JS/CSS/HTML) — the true-offline fallback.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // The fix: navigation requests never read the stale precached index.html
        // while a network is reachable.
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-shell',
              networkTimeoutSeconds: 3, // falls back to the precached shell if the
                                        // network doesn't answer in time — this is
                                        // what makes true offline-open still work
            },
          },
        ],
      },
    }),
  ],
})
```

### Pattern 2: Persisting the existing single QueryClient (PWA-02)

**What:** Wrap the already-existing `queryClient` (`src/lib/queryClient.ts`) with `persistQueryClient`, backed by `idb-keyval` — no new client, no new provider tree, exactly as that file's own doc comment anticipates.

**When to use:** Once, at app bootstrap (`src/main.tsx`), replacing the bare `<QueryClientProvider client={queryClient}>` wiring with a `PersistQueryClientProvider`.

**Example:**
```typescript
// Source: TanStack Query official docs (persistQueryClient, createSyncStoragePersister) — CITED
// src/lib/queryPersister.ts
import { get, set, del } from 'idb-keyval';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

// idb-keyval's get/set/del are async; createSyncStoragePersister's storage
// interface only requires getItem/setItem/removeItem that MAY return a Promise
// — this adapter shape is the officially-documented IndexedDB persister pattern.
export const idbPersister = createSyncStoragePersister({
  storage: {
    getItem: (key: string) => get(key),
    setItem: (key: string, value: string) => set(key, value),
    removeItem: (key: string) => del(key),
  } as unknown as Storage,
  key: 'careshift-query-cache',
});
```

```tsx
// src/main.tsx (replacing the bare QueryClientProvider)
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient } from './lib/queryClient';
import { idbPersister } from './lib/queryPersister';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: idbPersister,
        maxAge: Infinity, // never age out — the point is offline VIEWING, however stale
      }}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
);
```

### Pattern 3: The offline mutation gate (PWA-03)

**What:** One hook, `useOnlineStatus()`, is the single source of truth every mutation-triggering control checks — never a per-screen re-implementation of `navigator.onLine`.

**Example:**
```typescript
// src/hooks/useOnlineStatus.ts — extends the classifyError() pattern already
// established in src/routes/Login.tsx (lines 34-45 of that file)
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

Every button that calls `add.mutate`/`edit.mutate`/`remove.mutate`/`upsert.mutate` (in `Log.tsx`, `History.tsx`'s `StatusSheet`, `Children.tsx`, `Settings.tsx`) reads `useOnlineStatus()` and, when `false`, renders `disabled` with the shared "You're offline — connect to make changes" copy, rather than letting the mutation fire and fail.

### Anti-Patterns to Avoid
- **Relying on `navigateFallback` alone for freshness:** `generateSW`'s default `navigateFallback` precache behavior is cache-first for the app shell — without the `runtimeCaching` `NetworkFirst` override in Pattern 1, an already-installed user who is online will still see the OLD `index.html` until the new service worker finishes activating in the background, which can be a meaningfully long window for a "silent update" strategy with no user-facing prompt to force a reload.
- **A second `navigator.onLine` implementation per screen:** `Login.tsx`'s `classifyError` is scoped to login-specific error copy; do not copy its inline `navigator.onLine` check into every other screen — extract the shared `useOnlineStatus()` hook once and have every screen depend on that.
- **Persisting the session/auth query:** PocketBase's SDK already persists its own auth token via its `LocalAuthStore` (localStorage) independent of TanStack Query — do not let the query-cache persister also serialize `sessionQueryKey`'s data if it contains anything sensitive; scope persistence with `dehydrateOptions` if needed (see Open Questions).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Service worker / cache-busting on deploy | A hand-written `sw.js` with manual cache-version bumping | `vite-plugin-pwa` (Workbox `generateSW`) | Explicitly ruled out by CLAUDE.md ("What NOT to Use") — hand-written service workers are a well-known self-inflicted-outage vector (cache poisoning, forgetting to bump a version string) |
| Offline write queue / conflict resolution | A custom mutation-queue-and-replay system | Nothing — offline is read-only by product decision (PROJECT.md, ROADMAP.md Phase 4 notes) | Out of scope; a real sync engine (RxDB/PouchDB) is explicitly named as overkill in CLAUDE.md for "offline viewing only" |
| Relative-time formatting ("4 minutes ago") | A hand-rolled `Date.now() - then` bucketing function | `Intl.RelativeTimeFormat` (built-in, supported since iOS 14 / all modern browsers) | Zero-dependency, locale-correct, and avoids the exact class of hand-rolled-date-math bug the codebase's own `entryDisplay.ts` comment warns about (`new Date(dateString)` UTC-midnight parsing pitfalls) — though note this is a wall-clock timestamp, not a calendar date, so `Date` objects ARE appropriate here, just not custom bucketing logic |
| PDF generation for the year summary | `jsPDF` + `html2canvas` (or similar) | The browser's own print-to-PDF (`window.print()` + `@media print`) | Adds real dependency weight and documented mobile pagination bugs for a problem the browser already solves; see Export Format Recommendation |
| iOS/Android platform detection | Hand-rolled UA-string parsing scattered across components | One `src/platform/ios.ts` module (per CLAUDE.md's "isolate browser-only APIs behind a `platform/` module" constraint, already followed by `src/platform/env.ts` and `src/platform/prefs.ts`) | Matches the established codebase seam; a Capacitor wrapper later only needs to touch this one file |

**Key insight:** Every capability this phase needs (service worker, cache persistence, install-prompt capture, print-to-PDF) has a browser-native or officially-maintained-library solution; the only genuinely new code this phase writes is thin wiring (a few hooks/modules) plus one pure grouping function for the year summary. Resist the urge to add a PDF library, a UA-detection library, or a custom relative-time library — all three would be net-new dependencies solving problems the platform or one small module already solves.

## Common Pitfalls

### Pitfall 1: Stale `index.html` shell despite `registerType: 'autoUpdate'`
**What goes wrong:** A parent opens the already-installed app after a new version has been deployed and still sees the old build, sometimes indefinitely.
**Why it happens:** `generateSW`'s default `navigateFallback` precache is cache-first; `autoUpdate` makes the SW replace itself in the background, but the currently-open page keeps running against whatever shell it already loaded until a full reload happens, and the *next* cold-open may still race the SW's background update-check against the cached response.
**How to avoid:** The `NetworkFirst` `runtimeCaching` rule for navigation requests in Pattern 1 above — confirmed against official `vite-pwa-org.netlify.app` docs [CITED: vite-pwa-org.netlify.app/workbox/generate-sw].
**Warning signs:** After a deploy, reloading the installed app (not a fresh browser tab) still shows old copy/UI; DevTools Application > Service Workers shows an "waiting" worker that never activates on foreground.

### Pitfall 2: `beforeinstallprompt` only fires once per page load, and never on iOS
**What goes wrong:** A custom "Install" button that calls `.prompt()` on an event captured too late (after the component that wants to render the button has already mounted and missed the event) silently does nothing.
**Why it happens:** `beforeinstallprompt` fires once, early, and only in Chromium browsers that judge the page installable (valid manifest + registered SW + HTTPS). If nothing captured and cached the event at module scope before the button renders, the button has nothing to call `.prompt()` on.
**How to avoid:** Capture the event in a module-level singleton (`src/platform/installPrompt.ts`) attached via `window.addEventListener('beforeinstallprompt', ...)` at the earliest possible point (e.g., imported once from `main.tsx`), not inside a component's `useEffect` that might mount after the event already fired.
**Warning signs:** The install button renders but clicking it does nothing on Android Chrome; works fine on a fresh incognito load but not after the app has been open a while (event already consumed or missed).

### Pitfall 3: iOS `display-mode: standalone` detection needs two checks, not one
**What goes wrong:** The iOS instructional banner (D-07) shows even after the parent has already installed the app, or never shows at all.
**Why it happens:** `window.navigator.standalone` is iOS Safari's own (non-standard, boolean) property and is the reliable signal specifically on iOS; `window.matchMedia('(display-mode: standalone)').matches` is the standards-track check that Android/Chrome uses. Neither alone covers both platforms.
**How to avoid:** `const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;` combined with a UA sniff for iOS Safari specifically (`/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream`) to decide whether to even consider showing the iOS-specific banner [CITED: MDN Making PWAs installable].
**Warning signs:** The "tap Share → Add to Home Screen" banner reappears every session even after the parent has installed it.

### Pitfall 4: `window.print()` and blob-URL downloads are unreliable specifically in iOS **standalone** mode (the mode this phase's own success criteria require)
**What goes wrong:** The year-summary export works perfectly when tested in a normal Safari tab on iPhone, then breaks (blank/frozen print preview, or a download that silently does nothing) once the exact same app is opened from its home-screen icon.
**Why it happens:** This is a long-standing, repeatedly-reported iOS WebKit limitation: printing inside a fullscreen/standalone home-screen web app has documented failures (print dialog appears but the preview/printer-select is broken) going back to iOS 9 and still reported on current developer forums; separately, `<a download>` with a blob URL is documented as unreliable inside standalone home-screen web apps even though it works in a Safari tab (WebKit bug reports; the only reliable workaround found involves round-tripping through a `<source>`/popup-window trick). **Confidence: MEDIUM — corroborated across multiple independent Apple Developer Forum threads and GitHub bug trackers over several years, but no single canonical current Apple document confirms or denies it for the latest iOS version** [CITED: developer.apple.com/forums/thread/22911; aggregated WebSearch findings — treat as a real risk requiring the mandated real-device test, not as settled fact].
**How to avoid:** This is precisely why the phase's own notes already mandate iOS real-device testing "not optional" — make "print produces a usable result when the app is opened from the home screen icon, not just a Safari tab" an explicit UAT check. Ship `window.print()` as the primary mechanism (it is very likely fine — much of the negative evidence is old/iOS 9-era — but must not be assumed), and ship `navigator.share()` with a **text-only** payload as an always-present fallback button, since Web Share API text sharing is officially recommended by MDN specifically for standalone-display PWAs (it restores a "share" affordance the missing browser chrome removes) [CITED: developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Share_data_between_apps] and does not depend on print or downloads at all.
**Warning signs:** UAT fails specifically when the app is launched from the home-screen icon but passes in a plain Safari tab — this is the tell that it's this iOS-standalone-specific issue, not a general print/download bug.

### Pitfall 5: `noThirdPartyAssets.test.ts` guard breaking on a careless PWA config
**What goes wrong:** Adding `vite-plugin-pwa` with a copy-pasted tutorial config that references a CDN-hosted icon, font, or Workbox runtime script fails the existing `src/guards/noThirdPartyAssets.test.ts` build guard (D-20 — GDPR Art. 9 no-third-party-egress rule).
**Why it happens:** Many PWA tutorials assume Google Fonts or a jsDelivr-hosted Workbox runtime; `vite-plugin-pwa`'s own generated output is self-contained by default, but a manifest field or an `includeAssets` glob pointing at a public CDN URL would slip through if copied uncritically.
**How to avoid:** Keep every manifest icon path same-origin (`/pwa-*.png`, matching the pattern in Pattern 1's example); run `npm run build && npx vitest run src/guards/noThirdPartyAssets.test.ts` after wiring the plugin, before considering the PWA-packaging task done.
**Warning signs:** The guard test fails immediately after adding the plugin — check `dist/manifest.webmanifest` and the generated `sw.js` for any absolute non-origin URL.

## Export Format Recommendation (EXP-01/EXP-02)

Given the existing data model (`Entry { id, childId, parentId, startDate, endDate, noteStatus, submissionStatus, comment }` in `src/api/types.ts:37-49`) and display helpers (`dayCount`/`formatDateRange` in `src/lib/entryDisplay.ts`, `NOTE_OPTIONS`/`SUBMISSION_OPTIONS` badge labels in `src/lib/entryStatus.ts`), the three candidate approaches were evaluated against the phase's hard constraint that a real iPhone is a required test target, not an optional one:

| Approach | New dependency | Works on Android Chrome | Works on iOS Safari (Safari tab) | Works on iOS Safari (**standalone/installed**, the phase's actual target) |
|----------|-----------------|--------------------------|-----------------------------------|------------------------------------------------------------------------|
| **In-page printable view + `window.print()`** (recommended) | none | Yes — native "Save as PDF" in the print dialog | Yes — documented pinch-out-to-full-preview → Share Sheet flow | Likely yes, but **must be verified** — historically reported broken (Pitfall 4); this is exactly what the mandated real-device UAT step must check |
| Downloaded CSV/PDF file (`<a download>` + Blob) | `jsPDF`+`html2canvas` for PDF, or none for CSV | Yes | Yes | Documented unreliable (Pitfall 4) — same class of issue as print, for no additional benefit |
| `navigator.share({ files })` | none | Yes (Chrome supports file sharing) | **No — `canShare()` returns `false` for any `files` payload on iOS Safari, unconditionally** | No — inherits the Safari-wide limitation |

**Recommendation:** Build a dedicated print-styled year-summary view (own route, e.g. `/summary`) that groups the already-loaded `entries` by child for the selected year, rendering dates/day-count/parent/both statuses in a table styled with `@media print` rules (hide the bottom nav and any app chrome when printing; explicit `@page { size: A4 portrait; margin: ... }`). Trigger it with `window.print()` as the primary action. Add a `navigator.share()` button that shares a **plain-text** rendering of the same summary (title + one line per episode) as a guaranteed-everywhere fallback — feature-detect with `'share' in navigator` and fall back further to `navigator.clipboard.writeText()` with a "Copied — paste into Mail/Notes" confirmation if Web Share itself is unavailable (older desktop Safari/Firefox).

This adds **zero new dependencies**, reuses 100% of the existing display/formatting code, and gives every platform at least one working save/share path even if the iOS-standalone print concern (Pitfall 4) turns out to be real on the actual test device — because the text-share/clipboard fallback does not depend on print or blob downloads at all. The trade-offs here are not close enough to warrant a user checkpoint: the file-sharing/PDF-library alternatives either add real dependency weight for no corresponding reliability gain on the one platform (iOS standalone) where reliability is actually in question, or fail unconditionally on iOS (Web Share with files).

## Code Examples

### iOS Safari + standalone detection
```typescript
// Source: MDN Making PWAs installable (CITED) + Apple Developer Forums pattern (CITED)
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

### Install-prompt capture (module singleton)
```typescript
// Source: MDN beforeinstallprompt pattern (CITED)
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

### Year-summary grouping (EXP-01) — reuses existing helpers, no new API call
```typescript
// src/lib/yearSummary.ts — follows the same "pure fn + co-located test" pattern
// as src/lib/historyFilter.ts
import type { Child, Entry } from '../api/types';
import { dayCount, formatDateRange } from './entryDisplay';
import { NOTE_OPTIONS, SUBMISSION_OPTIONS } from './entryStatus';

export interface YearSummaryRow {
  entryId: string;
  dateRange: string;
  days: number;
  parentName: string;
  noteLabel: string;
  submissionLabel: string;
}

export interface YearSummaryGroup {
  childId: string;
  childName: string;
  rows: YearSummaryRow[];
  totalDays: number;
}

function label(options: typeof NOTE_OPTIONS | typeof SUBMISSION_OPTIONS, value: string): string {
  return options.find((o) => o.value === value)?.badgeLabel ?? value;
}

/** Every episode for `year`, grouped by child, in child-list order. Reuses
 *  dayCount/formatDateRange (src/lib/entryDisplay.ts) and the status badge
 *  labels (src/lib/entryStatus.ts) — no new formatting logic. */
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
      .map((e) => ({
        entryId: e.id,
        dateRange: formatDateRange(e.startDate, e.endDate),
        days: dayCount(e.startDate, e.endDate),
        parentName: parentNameOf(e.parentId),
        noteLabel: label(NOTE_OPTIONS, e.noteStatus),
        submissionLabel: label(SUBMISSION_OPTIONS, e.submissionStatus),
      }));
    return {
      childId: child.id,
      childName: child.name,
      rows,
      totalDays: rows.reduce((sum, r) => sum + r.days, 0),
    };
  });
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|---------------|--------|
| `create-react-app` PWA template (`cra-template-pwa`, `sw.js` via Workbox CLI manually wired) | `vite-plugin-pwa` with `generateSW` | CRA deprecated; Vite is the 2026 default bundler | Simpler, single-plugin config; no manual Workbox CLI step |
| `registerType: 'prompt'` with a visible "reload to update" toast | `registerType: 'autoUpdate'` for low-interaction utility apps | Ongoing best-practice split (prompt for apps with in-progress user data entry risk, autoUpdate for simple read-mostly apps) | Matches D-04/D-05 exactly — CLAUDE.md's own explicit call for this app |
| Custom `localStorage`-based query caching | `@tanstack/react-query-persist-client` + `idb-keyval` | TanStack Query v4+ officially shipped persist plugins | Removes hand-rolled serialization/hydration logic entirely |

**Deprecated/outdated:** Nothing in this phase's stack is deprecated; `vite-plugin-pwa` 1.x, Workbox 7.x, and TanStack Query 5.x are all current major versions as of this research date.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `date-fns` is not actually installed in this project (contradicting CONTEXT.md's note that it is "already the project's date library per CLAUDE.md's stack") | Project Constraints, Standard Stack Alternatives | Low — this is a `[VERIFIED: package.json]` fact-check, not a genuine assumption; flagged here because it corrects an inherited claim from CONTEXT.md/CLAUDE.md that the planner might otherwise carry forward uncritically |
| A2 | The `window.print()`/blob-download iOS-standalone-mode reliability issue (Pitfall 4) is corroborated only by aggregated WebSearch results (Apple Developer Forums threads, a GitHub PWA-bugs list, WebKit bug references) — no single official Apple document confirms it for the current iOS version | Common Pitfalls Pitfall 4, Export Format Recommendation | Medium — if the concern is overstated for current iOS versions, the recommended `navigator.share()` text fallback is still zero-cost to build regardless, so the downside of over-caution here is small; the downside of under-caution (shipping print-only with no fallback and it breaking on the real device) is a failed phase success-criterion (#5) discovered late |
| A3 | `@tanstack/react-query-persist-client` / `@tanstack/query-sync-storage-persister` / `@vite-pwa/assets-generator`'s `[SUS]` "too-new" legitimacy verdicts are false positives from a publish-date heuristic rather than genuine supply-chain risk | Package Legitimacy Audit | Low — independently cross-checked via `npm view <pkg> time.created` against the registry directly in this session, not merely asserted |

## Open Questions

1. **Should the persisted query cache exclude the `sessionQueryKey` query?**
   - What we know: PocketBase's SDK already persists the auth token itself via its own `LocalAuthStore` (localStorage), independently of TanStack Query's cache. The `sessionQueryKey` query result (`Session | null`, from `src/hooks/useSession.ts`) is likely just a light wrapper, not the raw token.
   - What's unclear: Whether `Session`'s shape (in `src/api/auth.ts`, not read in this research pass) contains anything sensitive enough to matter if also duplicated into IndexedDB via the query persister.
   - Recommendation: The planner/implementer should read `src/api/auth.ts`'s `Session` type before wiring persistence, and if it contains only non-sensitive fields (e.g., a boolean/parent-id), no exclusion is needed; if it duplicates the raw token, scope the persister with `dehydrateOptions: { shouldDehydrateQuery: (query) => query.queryKey[0] !== 'session' }`.

2. **Where does the "last synced" timestamp actually come from — a single global value or a per-query max?**
   - What we know: The app has four independent queries (`entries`, `children`, `parents`, `year_configs`/`yearConfigs`), each with its own TanStack Query `dataUpdatedAt`. D-02 wants one banner-wide "Last synced" figure.
   - What's unclear: Whether "last synced" should mean "the oldest of the four" (most conservative — the true worst-case staleness) or "the newest" (most optimistic) or simply "the entries query's own timestamp" (the data users care about most).
   - Recommendation: Use the **minimum** (oldest) `dataUpdatedAt` across the four queries that back the current screen — this is the conservative, honest reading of "last synced," and it is cheap to compute (`Math.min(...queries.map(q => q.dataUpdatedAt))`) from each query's own React Query state without any new tracking code.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| A real iPhone (physical device) | Success criteria #1, #2, #4, #5 — iOS has no reliable Simulator equivalent for `beforeinstallprompt` absence, standalone-mode print/share, and real Add-to-Home-Screen flow | Not verifiable from this environment | — | None — ROADMAP.md's own note already flags this ("iOS real-device testing is required, not optional") and STATE.md's Blockers/Concerns already tracks "secure the device before that phase begins" |
| Node.js / npm (for `npm install`, `npm run build`) | All new dependency installs, icon generation via `@vite-pwa/assets-generator` | Assumed available (existing project already builds) | — | — |
| HTTPS origin for the deployed app | PWA installability requires a secure context (`beforeinstallprompt`, service worker registration, Web Share API all require HTTPS or localhost) | Not directly verified in this research pass — PROJECT.md confirms the production target is the Hetzner VPS serving `pb_public/`, which per Phase 1's `src/platform/env.ts` `readAbsoluteHttpsUrl` enforces `https://` (or loopback `http://` for local dev only) | — | None needed if the VPS deploy (already in progress per STATE.md Blockers) terminates TLS before this phase ships to production |

**Missing dependencies with no fallback:**
- A physical iPhone for real-device testing — already tracked as a known blocker in STATE.md, not something this research can resolve.

**Missing dependencies with fallback:**
- None identified beyond the iPhone requirement above.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.11 [VERIFIED: package.json] + @testing-library/react 16.3.3 + jsdom 29.1.1 |
| Config file | `vite.config.ts` (`test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }`) [VERIFIED: vite.config.ts] |
| Quick run command | `npm run test -- <path>` (single file) |
| Full suite command | `npm run test` (also `npm run test:tz` for the `America/Los_Angeles` timezone pass, per the existing convention in `src/lib/entryDisplay.test.ts`) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PWA-01 | Manifest fields are present and correct in the built output | unit (guard-style, reads `dist/manifest.webmanifest` after build) | `npx vitest run src/guards/pwaManifest.test.ts` | ❌ Wave 0 |
| PWA-01 | Real install to Android + real iPhone home screen, including iOS re-login | manual-only | — (physical devices, two platforms) | n/a — inherently manual |
| PWA-02 | App renders last-synced entries/overview from IndexedDB cache when `navigator.onLine` is mocked `false` and no network mock resolves | component/flow (jsdom + fake-indexeddb or mocked persister) | `npx vitest run src/routes/Overview.flows.test.tsx` (extended) | ❌ Wave 0 — needs an offline-cache-hit test case added |
| PWA-03 | Every mutation-triggering control is `disabled` when `useOnlineStatus()` returns `false` | unit + component | `npx vitest run src/hooks/useOnlineStatus.test.ts` | ❌ Wave 0 |
| PWA-04 | The `NetworkFirst` runtime-caching config is present in the built service worker (regex/string check against generated `sw.js`, since Workbox itself can't run in jsdom) | unit (guard-style) | `npx vitest run src/guards/pwaManifest.test.ts` (same file as PWA-01's manifest check) | ❌ Wave 0 |
| PWA-04 | Deployed update picked up silently on next open | manual-only (requires two real deploys) | — | n/a — inherently manual |
| EXP-01 | `buildYearSummary` groups entries correctly per child/year, matches `dayCount`/`formatDateRange`/status-label output | unit | `npx vitest run src/lib/yearSummary.test.ts` | ❌ Wave 0 |
| EXP-02 | `window.print()` produces a usable result specifically in iOS standalone mode | manual-only, real device | — | n/a — inherently manual (Pitfall 4) |
| EXP-02 | `navigator.share()` fallback fires with the correct text payload when triggered | component (mock `navigator.share`) | `npx vitest run src/routes/YearSummary.flows.test.tsx` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm run test -- <touched files>`
- **Per wave merge:** `npm run test` (full suite) + `npm run test:tz`
- **Phase gate:** Full suite green, plus the manual real-device checklist (Android install, iPhone install + re-login, iPhone airplane-mode offline view, iPhone print/share in standalone mode) before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `src/guards/pwaManifest.test.ts` — asserts `dist/manifest.webmanifest` has the required fields (name, icons incl. maskable, display: standalone, start_url) and that the generated service worker contains a `NetworkFirst`-style runtime-caching entry for navigation requests; covers PWA-01/PWA-04's automatable half
- [ ] `src/hooks/useOnlineStatus.test.ts` — covers PWA-03
- [ ] `src/lib/yearSummary.test.ts` — covers EXP-01
- [ ] `src/routes/YearSummary.flows.test.tsx` — covers EXP-02's `navigator.share` fallback path
- [ ] Framework install: none — Vitest/Testing Library/jsdom are already fully configured; no new test-framework dependency needed

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No change this phase | PocketBase `LocalAuthStore` (existing, Phase 1) — untouched |
| V3 Session Management | Marginal | Ensure the TanStack Query cache persister does not duplicate sensitive session data into IndexedDB beyond what's already in `localStorage` (Open Question 1) |
| V4 Access Control | No change this phase | No new PocketBase collection or rule is added; export reads only already-authorized, already-fetched client-side data |
| V5 Input Validation | N/A — no new user input | Export/PWA features consume already-validated data (entries/children/parents are already zod-validated on write, per Phase 1/2) |
| V6 Cryptography | N/A | No new cryptographic operation |
| V9 (Data Protection, deprecated numbering) / GDPR-specific | Yes | The existing `src/guards/noThirdPartyAssets.test.ts` guard (D-20) — Pitfall 5 above — is the concrete control; the IndexedDB offline cache and the exported year-summary both now hold GDPR Art. 9 special-category child health data (illness dates) at rest on the device outside the original PocketBase datastore, which is a genuinely new data-residency surface this phase introduces |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Offline cache (IndexedDB) persisting child-health data indefinitely on a lost/shared device | Information Disclosure | Out of scope for a shared-single-login two-person household app per PROJECT.md's own scope (no per-user auth); document as an accepted risk consistent with the existing accepted-risk pattern in `03-SECURITY.md` (e.g., AR-03-04-style entry) — the household already accepts this trade-off for the shared-login model itself |
| A newly-added third-party asset URL (via a copy-pasted PWA tutorial snippet) creating an unintended egress channel for GDPR Art. 9 data | Information Disclosure | `src/guards/noThirdPartyAssets.test.ts` (existing, D-20) — re-run after adding `vite-plugin-pwa`, per Pitfall 5 |
| `beforeinstallprompt`/service-worker registration requiring a secure context | Tampering (MITM on an insecure origin) | Already enforced by `src/platform/env.ts`'s `readAbsoluteHttpsUrl` for the API origin; the same-origin static hosting means the SPA inherits the same HTTPS requirement automatically |
| Year-summary export (EXP-02) leaking data via an unintended share target or a cached print artifact | Information Disclosure | `navigator.share()`'s payload is entirely under app control (only dates/day-counts/parent/status — the same fields already shown in History); no health "diagnosis" or comment field is ever included, mirroring `NeedsAttentionList`'s existing T-03-09/T-03-13 disposition |

## Sources

### Primary (HIGH confidence)
- npm registry, direct `npm view` calls this session (2026-09-13) — all package versions, peerDependencies, and `time.created` values
- `package.json`, `vite.config.ts`, `index.html`, `.planning/PROJECT.md`, `.planning/STATE.md` — read directly this session; all in-repo claims tagged `[VERIFIED: <path>]`

### Secondary (MEDIUM confidence — official documentation, CITED)
- https://vite-pwa-org.netlify.app/workbox/generate-sw — `navigateFallback`, `runtimeCaching`, `NetworkFirst` pattern for navigation requests
- https://vite-pwa-org.netlify.app/guide/auto-update.html — `registerType: 'autoUpdate'` behavior, `skipWaiting`/`clientsClaim`
- https://vite-pwa-org.netlify.app/frameworks/react — `useRegisterSW` from `virtual:pwa-register/react`
- https://vite-pwa-org.netlify.app/guide/ — minimal `VitePWA` config shape
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable — `beforeinstallprompt`, iOS standalone detection
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Share_data_between_apps — Web Share API recommended specifically for standalone-display PWAs
- https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare — `canShare()` file-payload behavior

### Tertiary (LOW confidence — WebSearch aggregated, forum/community sourced, flagged for the mandated real-device validation)
- developer.apple.com/forums/thread/22911 and related Apple Developer Forums threads — iOS standalone-mode `window.print()` reliability (Pitfall 4, Assumption A2)
- developer.apple.com/forums/thread/95911 and GitHub `PWA-POLICE/pwa-bugs` — iOS standalone-mode blob-download reliability (Pitfall 4)
- Various 2026 PWA-on-iOS comparison/limitations articles (magicbell.com, hashhackers.com, bswen.com) — consistent in aggregate on iOS install/print/share limitations, individually LOW confidence

## Metadata

**Confidence breakdown:**
- Standard stack (vite-plugin-pwa, TanStack persist packages, idb-keyval): HIGH — versions and peer-compatibility directly verified against the npm registry this session
- PWA mechanics (manifest, service worker, autoUpdate, network-first navigation): HIGH — corroborated by official `vite-pwa-org.netlify.app` docs fetched this session
- iOS-standalone print/share/download reliability (Pitfall 4): MEDIUM-LOW — real, repeatedly-reported, but not confirmed against a single canonical current-iOS-version source; explicitly flagged for the phase's own mandated real-device UAT rather than presented as settled
- Export format recommendation: HIGH confidence in the *reasoning* (zero new dependencies, works across the widest platform matrix, has a guaranteed fallback), MEDIUM confidence in the underlying iOS print-reliability claim it's designed to hedge against

**Research date:** 2026-09-13
**Valid until:** 2026-10-13 (30 days — PWA tooling and iOS WebKit behavior both move fast enough that a stale-by-a-quarter re-check is warranted; re-verify iOS-specific claims immediately before the real-device UAT session regardless of this date)
