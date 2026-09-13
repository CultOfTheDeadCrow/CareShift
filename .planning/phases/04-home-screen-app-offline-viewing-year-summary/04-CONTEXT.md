# Phase 4: Home-Screen App, Offline Viewing & Year Summary - Context

**Gathered:** 2026-09-13
**Status:** Ready for planning

<domain>
## Phase Boundary

The finished app installs onto both parents' home screens (Android + a real iPhone), opens and shows the last-synced overview/history with no connection, disables anything that would mutate data while offline (never a silent accepted-then-lost edit), picks up a newly deployed version without leaving an installed user stranded on a stale build, and produces a per-child year summary (dates, day count, parent, both paperwork statuses) that can be saved or shared from the phone for the Krankenkasse. PWA packaging is deliberately last — the shell precached is the finished app, not a work-in-progress one.

</domain>

<decisions>
## Implementation Decisions

### Offline & staleness indicator
- **D-01:** A persistent top banner, shown app-wide on every screen while `navigator.onLine` is `false` — not a smaller per-screen note confined to Overview/History. Reuses/extends the `navigator.onLine` + status-mapping pattern already in `src/routes/Login.tsx`.
- **D-02:** Banner text is relative ("Last synced 4 minutes ago") by default, with the exact date/time available on tap (title attribute / tooltip / tap-to-reveal) — not always-exact-timestamp.
- **D-03:** The banner is a pure function of connectivity state — it disappears the instant `navigator.onLine` flips back to `true`. No "back online, refreshing…" transition toast; no flapping-transition logic to build or test.

### Update rollout behavior
- **D-04:** `vite-plugin-pwa` with `registerType: 'autoUpdate'` — the service worker swaps in a newly deployed build silently on next open/foreground. No "new version available" modal, no user-facing update prompt at all, matching CLAUDE.md's explicit guidance for a 2-person utility app.
- **D-05:** `onOfflineReady()` fires a one-time "works offline now" toast right after the very first successful precache (first install only) — kept deliberately as the one exception to "no update-related UI," since it's a one-time confidence signal rather than a recurring interruption.

### Install prompt UX
- **D-06:** Android/desktop Chrome: a custom "Add to home screen" button/CTA that captures `beforeinstallprompt` — not a bare reliance on the browser's own (easy-to-miss, inconsistent) native install affordance.
- **D-07:** iOS Safari has no `beforeinstallprompt` at all (confirmed: no install API exists on iOS regardless of approach), so it gets a **different** mechanism — a one-time dismissible instructional banner ("tap Share → Add to Home Screen") shown on first visit when iOS Safari + not-already-standalone is detected. This is the platform split: Android/desktop gets a real programmatic install button, iOS gets an instructional banner, because iOS structurally cannot support the former.
- **D-08:** Both the Android/desktop button and the iOS instructional hint stay permanently reachable from Settings after their initial banner/prompt is dismissed — dismissing once must never mean "gone forever." A parent who dismissed by accident (or wants to install later) always has an in-app way back.

### Claude's Discretion
- Exact banner/button visual placement and styling within the existing app-shell/Settings layout (follow the established `01-UI-SPEC.md`/`03-UI-SPEC.md` design-token conventions — spacing scale, two type weights, the reserved accent/destructive colors).
- Exact relative-time formatting library/approach for "Last synced X ago" (date-fns is already the project's date library per CLAUDE.md's stack).
- Year-summary export format (EXP-01/02) was raised as a gray area but not selected for discussion this session — deferred to research/planning to propose an approach (in-browser printable view vs. downloaded file vs. Web Share API) grounded in what's technically simplest given the existing entry/status data model, with a checkpoint back to the user if multiple approaches are genuinely equal.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### PWA mechanics (manifest, service worker, install, offline)
- `.claude/CLAUDE.md` §"PWA specifics (service worker / manifest / install / offline)" — the authoritative spec for manifest fields, `registerType: 'autoUpdate'`, `navigateFallback: '/index.html'`, the two-layer offline-viewing approach (TanStack Query persistence + Workbox app-shell precache), and the iOS-has-no-install-API constraint this phase's D-06/D-07 split is built on.
- `.claude/CLAUDE.md` §"Version Compatibility" — `vite-plugin-pwa 1.3.0` / Workbox 7 / `strategies: 'generateSW'` pinning.
- `.claude/CLAUDE.md` §"What NOT to Use" — explicitly rules out a hand-written service worker and a PouchDB/RxDB sync engine; offline-writes are out of scope per PROJECT.md.

### Project constraints this phase must respect
- `.planning/PROJECT.md` §"Constraints" — PWA/offline-viewing/no-mutation-queue constraints, dates-as-dates.
- `.planning/PROJECT.md` §"Out of Scope" — "Offline writes / mutation queue / sync engine" and "Web push notifications" are explicitly excluded; this phase must not accidentally reintroduce either while building the offline banner/update flow.
- `.planning/ROADMAP.md` §"Phase 4" — the 5 success criteria and 4 notes (PWA packaging last, network-first `index.html`, offline read-only, iOS real-device testing required) are the phase's locked scope; do not treat any of them as negotiable.

### Existing seams this phase extends
- `src/lib/queryClient.ts` — its own doc comment already states "Phase 4 layers cache persistence on top of this for offline viewing"; this is the intended integration point for `@tanstack/react-query-persist-client` + `idb-keyval`, not a new client.
- `src/routes/Login.tsx` — the existing `navigator.onLine` + fetch-status-to-message mapping pattern (lines ~17-43) is the established precedent for D-01/D-03's offline detection; extend this pattern rather than inventing a second one.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/lib/queryClient.ts` — the app's single `QueryClient`, already documented as the Phase 4 integration point for cache persistence.
- `src/routes/Login.tsx`'s offline-detection pattern (`navigator.onLine` check + status-to-copy mapping) — reusable/extendable for the app-wide offline banner (D-01/D-03).
- `@tanstack/react-query` is already a dependency (`^5.102.8`) — no new query-layer dependency needed, only the persist-client/storage-adapter packages CLAUDE.md names (`@tanstack/react-query-persist-client`, `@tanstack/query-sync-storage-persister`, `idb-keyval`).
- date-fns is already the project's date library (per CLAUDE.md stack) — available for the relative "X minutes ago" formatting in D-02.

### Established Patterns
- Design tokens (`src/styles/tokens.css`) are the single source of colors/spacing/type — any new banner/button/toast must consume `var(--token)` values, never hardcode.
- CSS Modules per component (`Component.module.css`), colocated with the `.tsx` file — the established styling convention throughout `src/components/` and `src/routes/`.
- Route-level flows tests (`*.flows.test.tsx`) alongside each route — the established test pattern for user-facing flows; a new install/offline-banner flow should follow this convention.

### Integration Points
- No PWA plugin (`vite-plugin-pwa`), manifest, or service worker exists yet in `vite.config.ts` / `package.json` — this phase adds all of it from scratch.
- No `public/manifest.webmanifest`, no app icons beyond `public/favicon.svg` — new 192px/512px/512px-maskable icons need to be produced.
- No cache-persistence wiring on `queryClient` yet — first Phase 4 addition point.

</code_context>

<specifics>
## Specific Ideas

No specific visual/copy examples were given beyond what's captured in Implementation Decisions above (e.g., "Last synced 4 minutes ago" as the illustrative banner copy, "works offline now" as the illustrative first-install toast copy) — open to standard approaches for exact wording, styled to match the existing app.

</specifics>

<deferred>
## Deferred Ideas

- **Year-summary export format (EXP-01/02)** — genuinely still open (in-browser printable view vs. downloaded file vs. Web Share API); not a scope-creep item, just not discussed this session. Research/planning should propose an approach and check back with the user only if the trade-offs are close.

### Reviewed Todos (not folded)
None — `todo.match-phase 4` returned zero matches.

</deferred>

---

*Phase: 4-home-screen-app-offline-viewing-year-summary*
*Context gathered: 2026-09-13*
