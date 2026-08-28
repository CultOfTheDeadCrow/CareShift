# Walking Skeleton — CareShift

**Phase:** 1 (Shared Household Account)
**Generated:** 2026-08-27

## Capability Proven End-to-End

> A parent signs in on their phone with the shared household email and password at the deployed HTTPS URL, and the app renders the household's real `children` rows read live from Appwrite Cloud (Frankfurt).

That single path exercises every layer this project will ever have: static Cloudflare Pages asset delivery → React SPA boot → `src/platform/env.ts` → `src/api/client.ts` (the only Appwrite import site) → Appwrite Auth session → `src/hooks/useSession.ts` auth gate → `src/api/children.ts` `listRows` → `src/api/map.ts` DTO mapping → `src/routes/Children.tsx` render.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Frontend framework | React 19.2.x + Vite 8.2.x, TypeScript 5.9.x, pure static SPA (no SSR) | PROJECT.md Constraints; static `dist/` keeps a later Capacitor wrap cheap and is what Cloudflare Pages serves |
| Backend | Appwrite Cloud, **Frankfurt region only** (`https://fra.cloud.appwrite.io/v1`) — Auth + TablesDB, no custom server | D-01/D-02/D-20. Kids' sick-day data is GDPR Art. 9 special-category data and must stay EU-resident. Region is immutable after project creation |
| Auth | One shared email+password account, provisioned once in the Appwrite console. **Login screen only — no signup path, ever.** Concurrent, individually revocable device sessions. Login email doubles as the recovery email | D-07/D-08/D-09. `createEmailPasswordSession` on login (never preceded by `deleteSessions()`); `deleteSession({ sessionId: 'current' })` on logout |
| Session persistence | Appwrite SDK default (cross-site cookie, falling back to a `cookieFallback` token in `localStorage` when Safari/iOS blocks the cookie); long default session lifetime | D-10. Custom endpoint domain (first-party cookie) and iOS storage eviction are Phase 4 concerns |
| Schema management | Schema-as-code in `appwrite.config.json`, applied with `appwrite push tables`. No console clickops as the source of truth | D-03; reviewable in git, reproducible against a fresh project |
| Calendar-date storage | **`"YYYY-MM-DD"` strings** — Appwrite `string` column, size 10 — end to end (column → DTO → UI). Appwrite `datetime` is never used for a calendar date | D-11 (one-way). Validated by the zod `ymd` schema: ASCII regex + a UTC round-trip real-calendar-date check. Phase 2 `entries.start_date`/`end_date` reuse this verbatim |
| Row identity | Client-generated `crypto.randomUUID()` passed as the Appwrite `rowId` on every create; a 409 is treated as success | D-12. Makes a retried/double-tapped create a no-op instead of a duplicate row that would inflate Phase 3 quota counts |
| Timestamps | Appwrite's server-maintained `$createdAt` / `$updatedAt`, surfaced on app DTOs as `createdAt` / `updatedAt`. No custom timestamp columns | D-13. Keeps a future stale-edit 409 guard cheap to add |
| Limits model | `year_configs` table keyed by a unique `year` integer, seeded with exactly one row for 2026. No limit numbers anywhere in `src/` | D-14 (one-way). A single mutable limits row would silently rewrite what past-year overviews show |
| Parents model | `parents` table with exactly two seeded rows at the stable ids `parent-a` / `parent-b` | D-15. Phase 2 `entries` reference these ids; renaming them later is a data migration |
| Child removal | Soft delete — an `archived_at` `"YYYY-MM-DD"` string (null when active). No delete permission on the `children` table | D-16/D-17. History and past-year counts must still resolve an archived child's name |
| Backend seam | `src/api/*.ts` is the **only** place `import … from 'appwrite'` appears. It exports plain async functions returning app-owned DTOs (`src/api/types.ts`), never Appwrite `Models.*` | D-04. Enforced by an ESLint `no-restricted-imports` rule, not convention |
| Browser-only APIs | Isolated in `src/platform/*` (`env.ts`, `standalone.ts`) | D-06 / PROJECT.md Constraints; the Capacitor escape hatch |
| Deployment target | Cloudflare Pages, push-to-deploy from the git remote, `public/_redirects` SPA fallback, `NODE_VERSION` build env | D-05. Only the no-personal-data static bundle is hosted there; all API traffic goes browser → Appwrite Frankfurt directly |
| Styling | Plain CSS + CSS custom-property design tokens (`src/styles/tokens.css`), co-located CSS Modules. System font stack, hand-authored inline SVG icons. No component library, no webfont, no icon package | 01-UI-SPEC.md Design System + D-20 (minimal deps, no third-party asset host) |
| Directory layout | Single Vite package at the repo root: `src/{api,hooks,schemas,platform,routes,components,styles,lib}`, `scripts/`, `public/`, `appwrite.config.json` | RESEARCH "Recommended Project Structure". No monorepo — D-01/D-02 removed the server that a `shared/` split was for |

## Stack Touched in Phase 1

- [ ] Project scaffold — Vite 8 + React 19 + TypeScript 5.9, ESLint 10 flat config (with the `appwrite`-import and limit-literal guards), Prettier, Vitest 4 + jsdom
- [ ] Routing — React Router 8, five real client routes (`/login`, `/reset-request`, `/reset`, `/children`, `/settings`, `/overview`) plus the session auth gate
- [ ] Database — `appwrite push tables` creates `children` / `parents` / `year_configs`; `scripts/seed.mjs` performs a real write (`parent-a`, `parent-b`, `yc-2026`); `listChildren()` performs a real read
- [ ] UI — the Login form is wired through `src/api/auth.ts` to a real Appwrite session, and the gated Children screen renders real Appwrite rows
- [ ] Deployment — Cloudflare Pages serves the built `dist/` at a real HTTPS URL where both parents can sign in from their own phones

## Out of Scope (Deferred to Later Slices)

Explicit so no later phase re-litigates Phase 1's minimalism:

- Any service worker, `vite-plugin-pwa`, web app manifest, install prompt, offline behaviour or update flow — **Phase 4** (D-05: the precached shell must be the finished one)
- Any sick-day `entries` table or logging UI — **Phase 2**
- Quota counting, the children × parents overview grid, alerts, and every limits-editing surface — **Phase 3**. Phase 1 creates and seeds `year_configs` but gives it **no read surface and no editing UI**
- Age-12 eligibility logic, "ages out" display, any computation on `birth_date` — **v2 (AGE-01..03)**. Phase 1 only stores the birthdate
- "Sign out all devices", the `$updatedAt` stale-edit 409 guard, in-app parent renaming, a custom SMTP sender, a custom Appwrite endpoint domain — deferred (CONTEXT Deferred Ideas)
- Realtime subscriptions — cross-device visibility in Phase 1 is TanStack Query refetch-on-mount/focus
- Any signup, account-creation or self-registration path — **never**, in any phase (D-07)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering the architectural decisions above:

- **Phase 2 — Sick-Day Logging & Paperwork:** adds `entries` to `appwrite.config.json` and `src/api/entries.ts` beside `children.ts`, reusing the `ymd` date contract for `start_date`/`end_date`, the client-UUID `rowId` pattern, and the `parent-a`/`parent-b` ids.
- **Phase 3 — Quota Overview, Limits & Alerts:** adds a pure `usedDays(parent, child, year)` counting module and gives `year_configs` its read surface and editing UI (CONF-01..04) via `src/api/config.ts`, which Phase 1 already exposes read-only.
- **Phase 4 — Home-Screen App, Offline Viewing & Year Summary:** adds `vite-plugin-pwa` over the finished shell; the TanStack Query persister wired thinly in Phase 1 becomes the offline-viewing mechanism with configuration only.
