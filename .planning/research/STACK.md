# Stack Research

**Domain:** Small offline-capable installable PWA (single-household, shared-login CRUD + quota tracking)
**Researched:** 2026-08-27
**Confidence:** HIGH on versions and tooling; MEDIUM on "React vs Svelte" framework pick (partly a taste call); HIGH on the Supabase + Cloudflare Pages + shared-login recommendation.

---

## TL;DR — The Recommended Stack

| Layer | Choice | One-line reason |
|-------|--------|-----------------|
| Language | TypeScript 5.9+ (or 7.x native) | Catches quota-math and status-flag bugs at compile time |
| SPA framework | **React 19 + Vite 8** | Biggest ecosystem, best-documented Capacitor + Supabase path, zero-risk for a solo dev |
| Routing | TanStack Router 1.x (or React Router 7) | Type-safe, file-free routing; small app needs ~4 routes |
| Server-state / cache | **TanStack Query 5 + persistQueryClient** | Gives "offline viewing of last-synced data" almost for free |
| PWA tooling | **vite-plugin-pwa 1.3 (Workbox 7)** | One plugin does manifest + service worker + offline shell + update flow |
| Backend + DB | **Supabase** (Postgres + Auth + auto data API) | No API code to write or maintain; SQL is ideal for per-year quota aggregation |
| Auth | **Supabase Auth, one shared email+password account** | Matches the product decision; real JWT so RLS is trivial |
| Hosting (frontend) | **Cloudflare Pages** | Unlimited bandwidth, no cold-pause, free, global edge |
| Keep-alive | GitHub Actions weekly cron → 1 Supabase REST call | Prevents the 7-day free-tier project pause |
| Styling | Tailwind CSS 4.x (optional) | Fast to build a clean mobile UI without a component library |
| Dates | date-fns 4.x | Calendar-year scoping, date ranges, "turns 12" math |
| Native escape hatch | Capacitor 8.x (add later, not now) | Wraps the existing `dist/` with near-zero changes |

**Cheapest path to "synced across 2 phones":** Supabase free project (Postgres + built-in data API + one shared login) + Cloudflare Pages for the static build + a weekly cron ping. **$0/month.** No server to run, no API to write. The only ongoing chore is that the cron ping must keep running (or you visit the app at least weekly).

---

## Recommended Stack (detail)

### Core Technologies

| Technology | Version (verified 2026-08-27, npm registry) | Purpose | Why Recommended |
|------------|--------------------------------------------|---------|-----------------|
| React | 19.2.x | UI framework | Largest ecosystem; every Capacitor/Supabase/PWA guide and AI assistant assumes it; for a solo dev the dominant risk is "getting stuck," and React has the most answers. Bundle size (~45KB) is irrelevant for a 2-user app. |
| Vite | 8.2.x | Build tool / dev server | De-facto standard SPA bundler in 2026; native `vite-plugin-pwa` integration; outputs a plain static `dist/` that Capacitor consumes directly. |
| TypeScript | 5.9.x (stable) or 7.0.x (new native compiler) | Type safety | Quota rules (15/child/parent, 35/parent cap, per-year reset) and two status enums are exactly the kind of logic types protect. Pin to 5.9 if any tooling lags the 7.0 native compiler. |
| vite-plugin-pwa | 1.3.0 | Manifest + service worker + install + update | Single plugin: generates `manifest.webmanifest`, precaches the app shell via Workbox 7, exposes `virtual:pwa-register` for the update prompt, supports `injectManifest` later if you need custom SW logic. Requires Node 18+ / Vite 5+. |
| @supabase/supabase-js | 2.112.x | DB client + auth + realtime | Talks to a hosted Postgres over HTTPS with generated CRUD endpoints — no backend code. `persistSession: true` keeps each phone logged in. Works identically inside a Capacitor WebView. |
| Supabase (platform) | hosted, free tier | Postgres 15 + Auth + PostgREST data API + Row Level Security | Relational model fits children → sick-day entries → per-year rollups; SQL views/RPC compute "days used vs remaining" server-side; RLS enforces access without you writing an auth layer. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tanstack/react-query | 5.102.x | Server-state caching, refetch, optimistic updates | Always — it is the offline-viewing mechanism (see below) and removes hand-rolled loading/error state. |
| @tanstack/react-query-persist-client | 5.102.x | Persist the query cache to storage | Always — writes last-fetched data to IndexedDB so the app renders instantly and works offline for viewing. |
| @tanstack/query-sync-storage-persister | 5.102.x | Persister backend | Pair with `idb-keyval` (below) rather than `localStorage` for larger/async-safe storage. |
| idb-keyval | 6.3.x | Tiny IndexedDB key-value wrapper | Storage target for the query persister; ~600 bytes, no schema. |
| @tanstack/react-router | 1.170.x | Routing | ~4 routes (overview, log entry, children, settings). Alternative: React Router 7. |
| date-fns | 4.x | Date math | Calendar-year filtering, date-range entries, age-out at 12, "approaching limit" checks. Avoid moment.js. |
| zod | 4.x | Runtime validation | Validate form input and (defensively) API responses; share types with TS. |
| react-hook-form | 7.x | Forms | Optional — only ~5 fields per entry; plain controlled inputs + zod are fine if you prefer fewer deps. |
| tailwindcss | 4.3.x | Styling | Optional but recommended — fast path to a clean mobile-first UI without shipping a component library. |
| workbox-window | 7.x | SW update helpers | Pulled in transitively by vite-plugin-pwa; only touch directly if you switch to `injectManifest`. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Vitest 3.x | Unit tests | Same config as Vite; test the quota-calculation module thoroughly — that is the app's core value. |
| @testing-library/react | Component tests | Standard. |
| Playwright 1.x | E2E / PWA smoke test | Verify install manifest, offline load, and the log→overview flow. |
| ESLint 9 (flat config) + Prettier | Lint/format | `eslint-plugin-react-hooks`, `@typescript-eslint`. |
| Supabase CLI | Local DB, migrations, type generation | `supabase gen types typescript` gives you typed table rows; run migrations as SQL files in git. |
| Wrangler (Cloudflare) | Deploy Pages / preview | Or just connect the GitHub repo to Cloudflare Pages for push-to-deploy. |

---

## PWA specifics (service worker / manifest / install / offline)

**Config (`vite.config.ts`):** add `VitePWA({ registerType: 'autoUpdate', manifest: {...}, workbox: {...} })`.

- **Manifest:** `name`, `short_name`, `theme_color`, `background_color`, `display: 'standalone'`, `start_url: '/'`, and 192px + 512px + a 512px `maskable` icon. This is what makes it installable.
- **Update strategy:** use `registerType: 'autoUpdate'`. For a 2-person utility app you do not want a "new version available" modal — just silently update on next load. Optionally still handle `onOfflineReady()` to toast "works offline now."
- **App-shell offline:** Workbox `generateSW` precaches all built JS/CSS/HTML. Set `workbox.navigateFallback: '/index.html'` so deep links work offline in the SPA.
- **Data offline (viewing):** two complementary layers —
  1. **TanStack Query + persistQueryClient → IndexedDB.** Last successful fetch of children/entries/counters is replayed instantly on load and while offline. This is the primary offline-viewing mechanism and needs ~15 lines of setup.
  2. **Workbox runtime caching** rule (`NetworkFirst`, short expiration) for Supabase `GET` REST URLs as a backstop.
- **Writes while offline:** out of scope per PROJECT.md ("usable offline for **viewing**"). Keep mutations online-only — much simpler than a real sync engine. Show a "you're offline, can't save" state on the log form.
- **Install prompt:** capture `beforeinstallprompt` (Android/desktop Chrome) and show your own "Add to home screen" button. **iOS Safari has no install API** — detect iOS + not-standalone and show a one-time hint ("Share → Add to Home Screen").

---

## Auth — single shared login

**Recommendation: Supabase Auth with exactly one `email + password` account that both parents share.**

- Create the account once (e.g. in the Supabase dashboard or a one-time signup). Both parents enter the same credentials on their phone once; `persistSession: true` + `autoRefreshToken: true` keep them logged in indefinitely.
- **RLS becomes trivial:** `alter table ... enable row level security;` then one policy per table: `to authenticated using (true) with check (true)`. Any logged-in session (i.e. the shared account) has full access; the public `anon` key alone can read/write nothing.
- No email confirmation flow, no password reset UI, no user management screens needed. If a password change is ever wanted, do it from the Supabase dashboard.

**Why not the alternatives:**

| Rejected approach | Why |
|-------------------|-----|
| Anonymous sign-in + RLS on `anon` | Anyone who extracts the (publicly shipped) anon key from the bundle can then read/write your data. A shared password is a real gate for near-zero extra work. |
| Client-side passphrase check, direct Supabase with `anon` key | Same problem — the anon key is in the JS bundle; the "gate" is cosmetic. |
| Supabase Auth with 2 separate accounts | The product explicitly chose one shared login; separate accounts reintroduce the account-management complexity you're avoiding, with no benefit (the app doesn't attribute rows to "who logged in" — the sick-day entry already records which parent). |
| HTTP Basic Auth at the edge (Cloudflare Access / Function) | Works, but adds a second auth system to reason about and complicates the Capacitor build; Supabase Auth already ships a JWT you need for RLS anyway. |

---

## Backend / database — options weighed

| Option | Setup cost | Ongoing maintenance | "No touch for weeks" behaviour | Verdict |
|--------|-----------|---------------------|-------------------------------|---------|
| **Supabase (recommended)** | Low — define tables, enable RLS, done | Very low | **Pauses after ~1 week idle** — needs a keep-alive cron; data safe, restorable ≤1 year | Best DX, SQL for quota rollups, zero API code. Accept the cron chore. |
| Firebase / Firestore | Low | Low | **Never pauses**; SDK has built-in offline persistence + write-sync | Strong alternative. Downsides: NoSQL modeling for what is relational data, quota-math is client-side or Cloud Functions, Google lock-in. Pick this if the keep-alive cron annoys you and you'll accept NoSQL. |
| PocketBase (self-host) | Medium — run one Go binary on a VPS | Low–medium (OS patches, backups) | Never pauses; backup = copy one SQLite file | Great "own your data, cheap, simple" pick if you already have/want a ~$4/mo VPS. Built-in auth, realtime, admin UI. More ops than "static + BaaS." |
| Thin custom API: Hono 4 on Cloudflare Workers + D1 (SQLite) or Turso | Medium — write ~150–250 lines of CRUD | Low | Never pauses; all on Cloudflare free tier | Everything on one no-pause free platform. Cost: you now own and maintain API code for a problem BaaS solves for free. Only worth it if the Supabase pause is a dealbreaker and you want SQL. |
| Pure local (IndexedDB, no server) | Lowest | None | N/A | **Fails the core requirement** — two phones would not share data. |

**Bottom line:** Supabase unless the weekly keep-alive genuinely bothers you; then Firebase Firestore (no server, no pause, best offline) or PocketBase (if you want a VPS and SQL).

---

## Installation

```bash
# Scaffold
npm create vite@latest careshift -- --template react-ts
cd careshift

# Core runtime
npm install @supabase/supabase-js \
  @tanstack/react-query @tanstack/react-query-persist-client \
  @tanstack/query-sync-storage-persister idb-keyval \
  @tanstack/react-router date-fns zod

# Styling (optional)
npm install tailwindcss @tailwindcss/vite

# PWA + dev tooling
npm install -D vite-plugin-pwa vitest @testing-library/react \
  @testing-library/jest-dom jsdom @playwright/test \
  eslint prettier typescript

# Supabase CLI (local dev + typed schema); install via your package manager or:
npm install -D supabase

# LATER — only when a real App Store presence is wanted:
# npm install @capacitor/core @capacitor/ios @capacitor/android
# npm install -D @capacitor/cli
# npx cap init            # set webDir: "dist"
# npx cap add ios && npx cap add android
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| React 19 + Vite | **Svelte 5 + Vite** (or SvelteKit 2 with `adapter-static` + `ssr=false`) | You personally prefer Svelte's lower boilerplate and reactivity model. It's a fully valid choice for this app — smaller bundle, less ceremony. Downside vs React: fewer copy-paste Capacitor/Supabase examples, smaller hiring/AI-assist pool. Keep the same backend/PWA/auth choices. |
| React 19 + Vite | Vue 3 + Vite | You already know Vue. Equivalent outcome. |
| Supabase | Firebase Firestore | Want zero server, zero pause, and best-in-class offline write-sync; accept NoSQL + Google lock-in. |
| Supabase | PocketBase on a VPS | Want to fully own the data, a single-file backup, and no free-tier pause games; accept running a small server. |
| Supabase auto data API | Hono 4 + Cloudflare Workers + D1/Turso | Want everything on Cloudflare's no-pause free tier and don't mind writing/maintaining the CRUD API. |
| TanStack Query cache persistence | RxDB / PouchDB / TanStack DB + RxDB | Only if you later need **offline writes with conflict resolution**. Overkill for "offline viewing" — adds a sync engine, schemas, and replication config for a 2-user app. |
| Cloudflare Pages | Netlify | Want bundled forms/identity/functions in one place; fine on the 100GB free bandwidth for a 2-user app. |
| Cloudflare Pages | GitHub Pages | Absolute minimum setup; loses preview deploys, headers config, and edge functions. Works for a pure static SPA. |
| Tailwind CSS | Plain CSS / CSS Modules | You want no build-time CSS tooling; the UI is small enough. |
| date-fns | Temporal (via polyfill) | You want the modern date API and accept a polyfill until native support is universal. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Next.js / Remix / SvelteKit with SSR | Server rendering adds a Node host to run and maintain, complicates the Capacitor wrap (Capacitor wants a static `dist/`), and buys nothing for a 2-user client-side app | Vite SPA (React/Svelte/Vue), static output |
| Redux / Redux Toolkit / MobX | This app has almost no client state; server state is TanStack Query's job | `useState` + TanStack Query. Add Zustand only if a genuine cross-component client-state need appears |
| create-react-app | Unmaintained; no PWA story; slow | Vite |
| Hand-written service worker | Easy to cache-poison yourself into a broken install that won't update | vite-plugin-pwa / Workbox `generateSW` |
| PouchDB/RxDB sync engine (at MVP) | Full offline-write replication is a large subsystem; requirement is offline **viewing** only | TanStack Query cache persistence |
| Supabase anonymous sign-in as the "auth" | Anon key ships in the bundle; provides no real gate | One shared Supabase Auth email/password account + RLS `to authenticated` |
| moment.js | Legacy, large, mutable API, in maintenance mode | date-fns 4 |
| Firebase Realtime Database (the old one) | Superseded; weaker querying | Firestore, if you go Firebase |
| Ionic Framework UI components | Pulls a large UI kit you don't need for ~4 screens; Capacitor does NOT require Ionic | Tailwind + plain elements |
| Vercel Hobby for the frontend | Commercial-use ToS caveats; function/build restrictions; 100GB cap | Cloudflare Pages |
| Paid auth providers (Auth0/Clerk) | Per-MAU pricing and integration overhead for a single shared login | Supabase Auth (free, already in the stack) |

---

## Keeping it Capacitor-ready (do these from day 1, add Capacitor later)

Capacitor 8.x is framework-agnostic and only needs a static build directory containing `index.html`. To keep the future wrap near-free:

1. **Ship a pure static SPA.** No SSR, no server-only routes, no Node runtime. `vite build` → `dist/`. Capacitor's `webDir` = `"dist"`.
2. **All backend access over absolute HTTPS URLs** (the Supabase project URL) from an env var (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). No same-origin `/api` assumptions — a WebView's origin is `capacitor://` or `https://localhost`, so relative API paths break. Absolute Supabase URLs "just work."
3. **Configure Supabase Auth redirect/allowed URLs** to include the Capacitor origins when you add native (`capacitor://localhost`, `http://localhost`). Email/password login needs no redirect handling; only OAuth would (you're not using it).
4. **Don't depend on browser-only APIs without a Capacitor plugin equivalent.** For this app you likely only need notifications later — use the Web Notifications API now, swap to `@capacitor/local-notifications` inside the native build via a thin wrapper. Keep such wrappers in one `platform/` module.
5. **Keep routing hash- or history-based and SPA-fallback safe** (`navigateFallback: '/index.html'`). History routing works in Capacitor WebViews.
6. **Feature-detect `display-mode: standalone` / `beforeinstallprompt`** rather than assuming a browser — so the install hint UI simply hides itself inside the native shell.
7. **Later, adding native is:** `npm i @capacitor/core @capacitor/ios @capacitor/android`, `npm i -D @capacitor/cli`, `npx cap init` (webDir `dist`), `npx cap add ios/android`, then `npm run build && npx cap sync` in CI. No app code changes if the above held.

---

## Version Compatibility

| Package | Compatible with | Notes |
|---------|-----------------|-------|
| vite-plugin-pwa 1.3.0 | Vite 5–8, Node ≥18 | Bundles Workbox 7. Use `strategies: 'generateSW'` (default) for MVP. |
| @tanstack/react-query 5.102 | React 18 & 19 | Persist packages are version-locked to the same 5.102.x line — upgrade them together. |
| @supabase/supabase-js 2.112 | Any framework, works in Capacitor WebView | Set `auth: { persistSession: true, autoRefreshToken: true }`. v2 is current; no v3. |
| React 19.2 | Vite 8, TanStack Router 1.x, RHF 7.x | React 19 is stable since Dec 2024; ecosystem support is mature by 2026. |
| Tailwind CSS 4.x | Vite 8 via `@tailwindcss/vite` | v4 is CSS-first config (`@theme` in CSS), not `tailwind.config.js`. Different from v3 tutorials. |
| Capacitor 8.x | Any static build; iOS 15+ / Android SDK per release notes | v9 is in prerelease — start on stable 8.x when you add native. |
| TypeScript 7.0.x (native compiler) | Most tooling by mid-2026, but verify ESLint/Vite plugin support | Fall back to TS 5.9.x if any dev-tool friction; language semantics are the same. |

---

## Confidence Assessment

| Claim | Confidence | Basis |
|-------|------------|-------|
| Package versions listed | HIGH | Pulled live from the npm registry on 2026-08-27 |
| vite-plugin-pwa is the standard PWA approach for Vite | HIGH | Official Vite PWA org docs; ubiquitous in 2026 guides |
| Supabase free projects pause after ~1 week idle; preventable via periodic requests; restorable ≤1 year | HIGH | Verified against official Supabase docs (`/guides/platform/free-project-pausing`) |
| Cloudflare Pages free tier = unlimited bandwidth, no pause | MEDIUM | Multiple 2026 comparison articles; not re-verified against Cloudflare's own pricing page in this pass |
| Shared Supabase Auth account + RLS `to authenticated` is a sound single-login pattern | MEDIUM-HIGH | Consistent with Supabase RLS docs; "shared password" is a product choice, not a technical risk |
| React over Svelte specifically | MEDIUM | Both work; recommendation weights ecosystem/lookup-support for a solo dev. Svelte is an explicitly endorsed alternative. |
| Capacitor 8.x wraps a static Vite `dist/` with minimal changes | HIGH | Verified against official Capacitor getting-started docs |
| TanStack Query persistence is sufficient for "offline viewing" (no sync engine needed) | HIGH | Matches the documented requirement scope; RxDB/PouchDB explicitly flagged as overkill |
| TypeScript 7.0 native compiler is production-ready by 2026-08 | LOW-MEDIUM | npm shows `typescript@7.0.2`; real-world tooling compatibility not verified — hence the 5.9 fallback |

## Sources

- npm registry (`npm view <pkg> version`), 2026-08-27 — all version numbers
- https://supabase.com/docs/guides/platform/free-project-pausing — pause window, prevention, restore limit (HIGH)
- https://supabase.com/docs/guides/auth/auth-anonymous and /docs/guides/database/postgres/row-level-security — anon vs authenticated role, RLS deny-by-default (MEDIUM)
- https://capacitorjs.com/docs/getting-started — current major version (v8), install/init/webDir for existing web apps (HIGH)
- https://vite-pwa-org.netlify.app/guide/ , /guide/auto-update.html , /workbox/ — plugin setup, registerType, Workbox 7, Node/Vite requirements (MEDIUM-HIGH)
- https://github.com/vite-pwa/vite-plugin-pwa — plugin repo / version history (MEDIUM)
- Multiple 2026 comparison articles for Cloudflare Pages vs Netlify vs Vercel free tiers (LOW individually; consistent in aggregate)
- rxdb.info articles + 2026 local-first guides — offline-sync landscape, used to justify NOT adopting a sync engine at MVP (LOW-MEDIUM)
- strapi.io / vercel.com / multiple 2026 articles — Svelte vs React tradeoffs (LOW individually)

---
*Stack research for: small offline-capable shared-login PWA (German Kinderkrankentage tracker)*
*Researched: 2026-08-27*
