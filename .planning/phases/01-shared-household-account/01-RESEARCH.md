# Phase 1: Shared Household Account - Research

**Researched:** 2026-08-28
**Domain:** Self-hosted PocketBase backend (auth + data API) for a two-parent shared-login PWA, deployed in a Podman container behind Traefik on a Hetzner VPS; React 19 + Vite SPA client
**Confidence:** MEDIUM-HIGH — PocketBase's own docs answer three of the four flagged research questions directly with quotable text; the fourth (Podman+Traefik routing convention) is inherently environment-specific and left as an operational choice, not a fact to verify.

> **Supersedes** the previous version of this file, which researched Appwrite Cloud (Frankfurt). Per 01-CONTEXT.md (updated 2026-08-28), the backend decision changed to self-hosted PocketBase. All Appwrite-specific content below is void.

<user_constraints>
## User Constraints (from 01-CONTEXT.md)

### Locked Decisions

- **D-01 (CHANGED 2026-08-28):** Backend is self-hosted PocketBase, in a container on the user's existing Hetzner VPS (smallest tier, already running Foundry VTT). Supersedes Appwrite Cloud. Appwrite Inc. is US-incorporated (Delaware) — CLOUD Act exposure regardless of Frankfurt data pinning. Self-hosted Appwrite was rejected too (multi-container stack, 4GB+ RAM recommended, resource contention risk). Reversibility: costly.
- **D-02:** No custom backend service beyond PocketBase itself. PocketBase provides Auth and a REST + realtime data API directly via the `pocketbase` JS SDK.
- **D-03 (CHANGED):** Schema lives as PocketBase migrations (`pb_migrations/*.js`), committed to the repo, applied automatically on server startup. Supersedes the prior `appwrite.json`/`appwrite push` mechanism. Reversibility: reversible.
- **D-04:** `src/api/*.ts` is the only place the PocketBase SDK is imported. Plain async functions (`listChildren`, `createChild`, `updateChild`, `archiveChild`, `restoreChild`, `login`, `logout`, `getSession`, …). Hooks (TanStack Query) and components never import `pocketbase` directly. DTOs are app-owned TypeScript types, mapped from PocketBase record shapes (`id`, `created`, `updated`, `collectionId`/`collectionName`). Reversibility: costly if violated.
- **D-05:** Phase 1 deploys a bare SPA to Cloudflare Pages (push-to-deploy). No service worker, no PWA manifest, no offline behaviour (Phase 4). Backend lives on a separate origin (new PocketBase subdomain via Traefik). PocketBase's CORS settings must allow the Cloudflare Pages production origin **and** the `*.pages.dev` preview origin.
- **D-06:** API calls use an absolute PocketBase endpoint URL from env vars; browser-only APIs stay behind a `platform/` module.
- **D-21 (NEW):** PocketBase runs in a Podman container on the Hetzner VPS, matching Foundry VTT's deployment, routed through the VPS's existing Traefik reverse proxy on a new subdomain (hostname supplied by user at deploy time — not a planning-time value). Traefik terminates TLS (Let's Encrypt) same as it already does for Foundry. Reversibility: reversible.
- **D-07:** The single shared account is provisioned once via the PocketBase Admin UI (email + password, in the `users` auth collection). App ships a login screen only — no signup UI, ever. Reversibility: reversible.
- **D-08 (CHANGED):** No automated email-based recovery in v1. Self-hosted PocketBase has no default mail sender. ACCT-04 satisfied via a manual path: VPS owner resets the password directly through the PocketBase Admin UI (superuser access). The account's email is still the identifying "recovery email" referenced by ACCT-04 — no self-service automated flow in v1. Reversibility: reversible (SMTP recovery addable later without migration).
- **D-09:** Concurrent device sessions on the one credential — PocketBase issues an auth token per login; multiple devices holding independent tokens simultaneously is default behavior. Per-device sign-out semantics need research (resolved below). A "sign out all devices" action (rotating the auth collection's token secret) is **not** in Phase 1.
- **D-10:** Long-lived, persisted session — rely on the PocketBase SDK's default browser-storage session persistence and a configured token duration long enough that closing/reopening the app doesn't require re-login. Exact token-TTL configuration and refresh behavior need research (resolved below).
- **D-11:** Calendar dates stored as `"YYYY-MM-DD"` strings end to end — DB field, api/ DTO, client. PocketBase has no dedicated `DATE` type (its `date` field stores a full ISO datetime internally); validation is a zod schema `/^\d{4}-\d{2}-\d{2}$/` plus a real-calendar-date check. Covers `children.birth_date` in Phase 1; `entries.start_date`/`end_date` in Phase 2. Reversibility: one-way.
- **D-12 (RESEARCH NEEDED):** Record-ID/idempotent-create strategy — resolved below (client-supplied 15-char ID is the chosen mechanism; see Research Findings).
- **D-13:** Use PocketBase's server-maintained `created`/`updated` system fields (PocketBase's equivalent of `$createdAt`/`$updatedAt`). api/ wrapper surfaces them as `createdAt`/`updatedAt`. Reversibility: reversible.
- **D-14:** Per-year limits model, locked now. `year_configs` collection `{ year (int, unique), perChildLimit (int), perParentCap (int) }`, seeded 2026 = 15/35. No editing UI/read surface in Phase 1. No `15`/`35` literals in application code. Reversibility: one-way.
- **D-15:** Two parents modelled as a `parents` collection with exactly two fixed rows, seeded with stable IDs and placeholder display names. No add/remove ever. Reversibility: costly.
- **D-16:** Removal is soft-delete: `archived_at` `"YYYY-MM-DD"` string (null when active) on the child record. No hard delete. Reversibility: reversible.
- **D-17:** Archived children restorable from the UI (small "Archived" section/toggle, un-archive clears `archived_at`). Re-adding a same-named child creates a separate record.
- **D-18:** Birthdate optional and inert in v1. Nullable `"YYYY-MM-DD"` string. No eligibility/age logic in Phase 1.
- **D-19:** Child name required; rename always allowed, immediately reflected everywhere (referenced by ID).
- **D-20 (STRENGTHENED):** EU-hosted data only — self-hosted PocketBase on the user's Hetzner VPS. No analytics, no third-party fonts, no error-tracking that captures request bodies, no non-EU service touches this data (GDPR Art. 9). Self-host fonts. Minimal dependency list. Reversibility: one-way in practice.

### Claude's Discretion

- Repo layout (monorepo with `shared/` for zod schemas + `src/` for the client, vs. a single package) — the `api/` seam (D-04) and shared zod types (D-11) are the only hard structural constraints.
- Router choice (TanStack Router vs. React Router) and whether Tailwind is used.
- Exact zod schema file location and the `TZ`-shifted test setup.
- Login screen UX, password-strength hinting, and any login rate-limiting beyond PocketBase's built-in protections.
- `parents` seed placeholder names and how/whether they get edited before Phase 3.
- Whether PocketBase runs via a bare `podman run` unit, a `podman-compose` file, or a systemd-managed Podman quadlet — match however Foundry is already managed on the VPS.

### Deferred Ideas (OUT OF SCOPE)

- Update stale research + CLAUDE.md docs (STACK.md, ARCHITECTURE.md, SUMMARY.md, `.claude/CLAUDE.md` stack tables) — not required to plan/build Phase 1.
- Automated SMTP-based password recovery.
- "Sign out all devices" action (rotate the auth collection's token secret).
- Stale-edit conflict guard using `updated` (D-13).
- Rename parent display names in-app (rides with Phase 3 Settings).
- Age-12 eligibility (v2, AGE-01..03).
- Read-only display of current limits before Phase 3.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ACCT-01 | Two parents sign in to one shared account with email and password | PocketBase `users` auth collection ships by default; `authWithPassword` on the `pocketbase` JS SDK; login screen only, no signup UI (D-07) |
| ACCT-02 | Session persists across app restarts on each device | `LocalAuthStore` (SDK default) persists to `localStorage`; explicit `authToken.duration` set via migration on the `users` collection, not left at PocketBase's default (see Session Model finding) |
| ACCT-03 | Both devices see the same data; a change on one appears on the other after sync | Standard PocketBase REST GET + TanStack Query refetch (on focus/mount/interval); realtime `subscribe()` documented as an available upgrade, not required for Phase 1 |
| ACCT-04 | Account has one recovery email that can reset a lost password | Manual path (D-08): VPS owner edits the `users` record's password via Admin UI, authenticated as the PocketBase **superuser** (a separate credential from the shared `users` account) |
| ACCT-05 | User can sign out from any screen | `pb.authStore.clear()` — no logout endpoint exists server-side (PocketBase is stateless); see Session Model finding for what "this device only" can mean |
| CHILD-01..05 | Add/edit/archive/restore/list children, optional birthdate | Standard PocketBase collection CRUD; `archived_at` soft-delete column (D-16); API rule `@request.auth.id != ""` scopes all children endpoints to any authenticated shared-account session |
</phase_requirements>

## Summary

PocketBase (Go binary v0.40.x + embedded SQLite, `pocketbase` JS SDK v0.28.x) directly answers three of the four flagged research questions from official documentation, and the fourth (idempotent record IDs) resolves to a documented, usable mechanism rather than requiring a workaround.

**Record IDs (D-12):** PocketBase's `id` field constraint is not "auto-generated only" — the create endpoint explicitly accepts a **client-supplied 15-character string** as the `id` (`"Optional id: String — 15 characters string to store as record ID. If not set, it will be auto generated."` [CITED: pocketbase.io/docs/api-records/]). A duplicate `id` on create returns HTTP 400 with a `validation_not_unique`-style per-field error under `data.id`, which the `api/` wrapper can catch and treat as "already created, no-op." This resolves D-12 as option (a): a client-generated 15-char ID (not a full UUID — UUIDs are 36 chars and PocketBase's own ID generator is 15-char base62-ish, so the client must produce or truncate/derive a compliant 15-char token, not reuse `crypto.randomUUID()` verbatim).

**Session model (D-09, D-10):** PocketBase is explicitly and permanently stateless — "tokens are not stored in the database," and there is no server-side session table to revoke individual devices from [CITED: pocketbase.io/docs/authentication/]. There is also no logout endpoint; "sign out" is purely a client-side `pb.authStore.clear()`. Multiple devices holding independently-issued tokens is the natural consequence of statelessness (matches D-09 exactly, no extra work needed). Per-device-only revocation is **not achievable** without moving off PocketBase's default auth model — the only server-side invalidation lever is rotating the auth collection's signing secret, which invalidates every token for every device at once (already correctly deferred as "sign out all devices," out of scope). Token duration is **collection-configurable** (`authToken.duration`, seconds) but sources disagree on the shipped default (candidates seen: 7 days / 14 days) — **do not rely on the default**; a Phase 1 migration must explicitly set `authToken.duration` on the `users` collection to a long value (e.g. 90+ days) to satisfy "closing and reopening the app does not require re-login" (ACCT-02/D-10).

**CORS (item 3):** PocketBase's default is **allow-all origins** (`--origins` flag defaults to `*`), and the flag supports wildcard patterns via `*`/`?` converted to regex — so `--origins="https://<production-domain>,https://*.pages.dev"` is the documented mechanism for both the Cloudflare Pages production origin and preview subdomains [CITED: pocketbase.io/docs (CORSConfig / serve flags), cross-checked against GitHub discussion consensus].

**Migrations (item 4):** `pb_migrations/*.js` files export `migrate((app) => { ... })`, named `[unix_timestamp]_[description].js`; the prebuilt PocketBase binary runs with `--automigrate` **enabled by default**, so schema/collection changes made via the Admin UI or API auto-generate migration files, and on every server start PocketBase applies any pending migration files it finds in `pb_migrations/` (tracked in an internal `_migrations` table) [CITED: pocketbase.io/docs/js-migrations/]. In a container, this means: bake `pb_migrations/` into the image (or mount it as a volume) and PocketBase applies pending ones on boot — including after a Podman container restart, since the applied-migrations ledger (`_migrations` table) lives in `pb_data/data.db`, which must be a persisted volume separate from the image.

**Podman/Traefik deployment (item 5):** No official PocketBase Docker image exists; the official docs ship a minimal Alpine (or Alpine→scratch multi-stage) Dockerfile that downloads the release zip [CITED: pocketbase.io/docs/going-to-production/]. Podman is Docker-CLI/API-compatible via `podman.socket`; Traefik's Docker provider can point at the Podman socket (`providers.docker.endpoint: unix:///run/podman/podman.sock`) for label-based discovery, or Traefik can use static/file-provider config that needs no socket access at all. Given Foundry VTT is already running this way on the same VPS, **match its existing pattern exactly** (same provider config, same socket exposure, same quadlet vs. compose choice) rather than introducing a second routing convention — this is an operational/environment fact only the user can supply, flagged as `[ASSUMED]` pending on-VPS confirmation.

**Primary recommendation:** Add `pocketbase` (JS SDK) to the existing React 19 + Vite + TanStack Query + zod stack (all unchanged from STACK.md); author `pb_migrations/*.js` files that (1) create the `children`/`parents`/`year_configs` collections with `@request.auth.id != ""` rules, (2) explicitly set `authToken.duration` on the built-in `users` collection to a long value, (3) seed the two `parents` rows and the 2026 `year_configs` row; build a Go-Alpine-derived Dockerfile per the official docs and run it in Podman using whatever provider convention Foundry already uses for Traefik.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Auth (login, session persistence, sign-out) | Browser / Client | API / Backend (PocketBase issues/validates the JWT) | PocketBase's SDK owns token storage/refresh client-side; the server only validates — no server session state to manage |
| Household data (children CRUD) | API / Backend (PocketBase collections) | Browser / Client (api/ wrapper + TanStack Query cache) | PocketBase's REST + rules engine is the sole data authority; client caches for responsiveness only |
| Cross-device sync (ACCT-03) | API / Backend (source of truth on every GET) | Browser / Client (refetch policy) | No push/realtime requirement in Phase 1 — plain refetch-on-focus/mount is sufficient; realtime is an available but non-required upgrade |
| Schema / migrations | API / Backend (`pb_migrations/*.js`, applied by the PocketBase process) | — | Schema-as-code lives with the backend process, not the SPA |
| Reverse proxy / TLS / routing | Infra (Traefik on the VPS) | — | Outside the app's build; an operational/deployment concern only |
| CORS enforcement | API / Backend (`--origins` flag on the PocketBase process) | — | Configured at the PocketBase serve layer, not in application code |
| `platform/` browser-only APIs | Browser / Client | — | Isolates `localStorage`/`navigator` calls per PROJECT.md Constraints, keeps Capacitor path cheap |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|---------------|
| pocketbase (JS SDK) | 0.28.0 [VERIFIED: npm registry, `npm view pocketbase version` = 0.28.0, published 2026-08-19; package identity cross-checked — `repository.url` = `git://github.com/pocketbase/js-sdk.git`, the official PocketBase org SDK repo] | Talks to the PocketBase REST/realtime/auth API from the browser | The only client library PocketBase ships/documents; framework-agnostic, matches D-02/D-04 |
| PocketBase (server binary) | v0.40.1 [CITED: pocketbase.io/docs/going-to-production/ Dockerfile example `ARG PB_VERSION=0.40.1`; cross-checked against WebSearch "latest release v0.40.1 published August 24, 2026"] | Auth + data API + Admin UI + embedded SQLite, single binary | Locked by D-01 |
| react | 19.2.8 [VERIFIED: npm registry] | UI framework | Unchanged from STACK.md; frontend decisions are backend-agnostic |
| vite | 8.2.2 [VERIFIED: npm registry] | Build tool / dev server | Unchanged from STACK.md |
| typescript | 7.0.2 (stable 5.9.x also current if 7.x tooling friction appears) [VERIFIED: npm registry] | Type safety | Unchanged from STACK.md |
| @tanstack/react-query | 5.102.8 [VERIFIED: npm registry] | Server-state cache/refetch for the `api/` layer's data hooks | Explicitly named in CONTEXT.md D-04 ("Hooks (TanStack Query)") — already locked, not a discretionary pick |
| zod | 4.5.1 [VERIFIED: npm registry] | Runtime validation of the `"YYYY-MM-DD"` date strings and form input | Locked by D-11's validation approach |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tanstack/react-router | 1.170.32 [VERIFIED: npm registry] | Typed routing | Recommended default for the ~2-3 Phase 1 routes (Login, Children) growing to ~4 later; Claude's Discretion per CONTEXT.md — react-router-dom 7.18.3 is an equally valid pick if preferred |
| tailwindcss | 4.3.3 [VERIFIED: npm registry] | Styling | Optional per CLAUDE.md/CONTEXT.md discretion |
| @vitejs/plugin-react | 6.1.1 [VERIFIED: npm registry] | Vite React plugin | Required for any Vite + React setup |
| vitest | 4.1.11 [VERIFIED: npm registry] | Unit tests, incl. the `TZ`-shifted date-validation suite | Same Vite config; test the date-string zod schema under `TZ=America/Los_Angeles` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Client-supplied 15-char record ID (D-12 resolution) | PocketBase auto-ID + separate `client_token` unique field | Auto-ID avoids the 15-char-format constraint entirely and is simpler to generate correctly, at the cost of a second unique-indexed column and an extra "look up by client_token" step on retry. Chosen: client-supplied ID — fewer moving parts, PocketBase already treats a duplicate `id` as the natural idempotency check (400 on retry = no-op), no second column needed. |
| TanStack Router | react-router-dom 7.18.3 | Both current and valid; TanStack Router's type-safe route params fit the mostly-typed codebase slightly better, but this is genuinely discretionary per CONTEXT.md. |
| PocketBase realtime (`subscribe()`) for ACCT-03 | Plain TanStack Query refetch (staleTime + refetchOnWindowFocus) | Realtime is documented and available at no extra dependency cost, but ACCT-03 only requires "appears on the other after sync," not live push. Starting with polling/refetch avoids managing a persistent WebSocket connection and its reconnect/backoff logic in Phase 1; realtime is a clean addition later without a data-model change. |

**Installation:**
```bash
npm install pocketbase react react-dom
npm install -D vite @vitejs/plugin-react typescript vitest
npm install @tanstack/react-query zod
# discretionary:
npm install @tanstack/react-router   # or react-router-dom
npm install -D tailwindcss @tailwindcss/vite
```

**Version verification:** All versions above were checked live against the npm registry on 2026-08-28 via `npm view <pkg> version`. The PocketBase server binary version was cross-checked against the official docs' own Dockerfile example plus an independent WebSearch of the GitHub releases page — both agree on v0.40.1 as current at research time. Re-verify the server binary version at deploy time since PocketBase ships frequent point releases.

## Package Legitimacy Audit

| Package | Registry | Age (latest publish) | Downloads/wk | Source Repo | Verdict | Disposition |
|---------|----------|----------------------|--------------|--------------|---------|-------------|
| pocketbase | npm | 2026-08-19 | 225,515 | github.com/pocketbase/js-sdk | SUS ("too-new") | **False-positive** — heuristic flags recent *version* publish, not package age; repo matches the official PocketBase GitHub org, download count is substantial for a scoped-audience SDK. Approved without a checkpoint. |
| react / react-dom | npm | 2026-07-21 | 173M / 162M | github.com/react/react | OK | Approved |
| vite | npm | 2026-08-20 | 175.9M | github.com/vitejs/vite | SUS ("too-new") | **False-positive** — same recency heuristic; hundreds of millions of weekly downloads, canonical repo. Approved without a checkpoint. |
| typescript | npm | 2026-07-08 | 275.9M | github.com/microsoft/TypeScript | OK | Approved |
| zod | npm | 2026-08-28 | 275.4M | github.com/colinhacks/zod | SUS ("too-new") | **False-positive** — published same day as this research pass; canonical repo, dominant download share. Approved without a checkpoint. |
| @tanstack/react-router | npm | 2026-08-22 | 23.3M | github.com/TanStack/router | SUS ("too-new") | **False-positive** — active TanStack monorepo release cadence; canonical repo. Approved without a checkpoint. |
| react-router-dom | npm | 2026-08-28 | 43.5M | github.com/remix-run/react-router | SUS ("too-new") | **False-positive** — same pattern; canonical repo. Approved without a checkpoint. |
| tailwindcss | npm | 2026-07-16 | 127.3M | github.com/tailwindlabs/tailwindcss | OK | Approved |
| vitest | npm | 2026-08-18 | 98.4M | github.com/vitest-dev/vitest | SUS ("too-new") | **False-positive** — same pattern; canonical repo. Approved without a checkpoint. |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** pocketbase, vite, zod, @tanstack/react-router, react-router-dom, vitest — all six share the identical "too-new" reason, which the legitimacy tool derives from *most recent version's publish date*, not package provenance. Every flagged package has an authoritative GitHub org repo match and download counts in the tens-to-hundreds of millions per week (or, for the narrower `pocketbase` SDK, 225K/wk against a genuinely small total addressable audience). **No `checkpoint:human-verify` is warranted for these** — the planner should treat this table as the completed verification rather than re-gating the install. If any future dependency shows `SUS`/`SLOP` with a *low* download count or *no* matching repo, that is the actual signal to gate on.

## Architecture Patterns

### System Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                CLIENT — bare SPA on Cloudflare Pages               │
│                                                                      │
│   ┌────────────┐        ┌──────────────┐                           │
│   │ LoginRoute │        │ ChildrenRoute │        (~2-3 routes,      │
│   └─────┬──────┘        └──────┬────────┘         Phase 1 scope)   │
│         └───────────┬──────────┘                                    │
│              ┌───────┴────────┐                                     │
│              │  hooks/ (TanStack Query)  │  useAuth / useChildren   │
│              │  cache, refetch-on-focus  │                          │
│              └───────┬────────┘                                     │
│              ┌───────┴────────┐                                     │
│              │   src/api/*.ts  │  ◄── ONLY place `pocketbase` SDK   │
│              │  (D-04 seam)    │      is imported                   │
│              └───────┬────────┘                                     │
│              ┌───────┴────────┐                                     │
│              │  platform/      │  localStorage / navigator wrapper  │
│              └───────┬────────┘                                     │
└──────────────────────┼──────────────────────────────────────────────┘
                        │  HTTPS  (Authorization: Bearer <token>)
                        │  PocketBase JS SDK → env-var endpoint URL
┌──────────────────────┼──────────────────────────────────────────────┐
│                       ▼                                              │
│              Traefik (existing, on the Hetzner VPS)                  │
│              new subdomain → TLS (Let's Encrypt) → routes to:        │
│                        │                                              │
│              ┌─────────┴─────────┐                                   │
│              │  PocketBase        │  Podman container                │
│              │  (single Go binary)│  matches Foundry VTT's           │
│              │  ┌───────────────┐ │  deployment convention           │
│              │  │ pb_migrations/│ │  ← baked into image / mounted    │
│              │  │ (schema-as-   │ │    applied on every boot         │
│              │  │  code, git)   │ │                                  │
│              │  └───────────────┘ │                                  │
│              │  ┌───────────────┐ │                                  │
│              │  │ users (auth)  │ │  ← default collection, shared    │
│              │  │ _superusers   │ │  ← Admin UI login, VPS owner only│
│              │  │ children      │ │  ← @request.auth.id != "" rule  │
│              │  │ parents       │ │  ← 2 seeded rows                 │
│              │  │ year_configs  │ │  ← 2026 = 15/35 seeded row       │
│              │  └───────────────┘ │                                  │
│              │  ┌───────────────┐ │                                  │
│              │  │ pb_data/      │ │  ← PERSISTED VOLUME              │
│              │  │  data.db      │ │    (survives container restart;  │
│              │  │  (_migrations │ │     holds actual rows + applied- │
│              │  │   ledger)     │ │     migrations ledger)           │
│              │  └───────────────┘ │                                  │
│              └────────────────────┘                                  │
└────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure

```
shared/
  schema.ts            # zod schemas: dateString, ChildDTO, ...
pb_migrations/          # PocketBase schema-as-code, applied on server start
  1700000000_create_children_collection.js
  1700000001_create_parents_collection.js
  1700000002_create_year_configs_collection.js
  1700000003_seed_parents.js
  1700000004_seed_year_config_2026.js
  1700000005_set_users_token_duration.js
src/
  api/
    client.ts          # new PocketBase(baseUrl); ONLY file importing 'pocketbase'
    auth.ts             # login, logout, getSession
    children.ts         # listChildren, createChild, updateChild, archiveChild, restoreChild
  hooks/
    useAuth.ts
    useChildren.ts
  routes/
    Login.tsx
    Children.tsx
  platform/
    storage.ts           # wraps localStorage access
  main.tsx
Dockerfile               # Alpine-based, per pocketbase.io/docs/going-to-production/
```

### Pattern 1: The `api/client.ts` seam wrapping the PocketBase SDK

**What:** A single module constructing `new PocketBase(import.meta.env.VITE_PB_URL)` and exporting the instance (or a thin accessor). Every other `api/*.ts` file imports from here, never from `'pocketbase'` directly.
**When to use:** Always — this is D-04, a locked decision.
**Example:**
```typescript
// src/api/client.ts
// Source: pocketbase.io/docs/ (SDK usage pattern) — CITED
import PocketBase from 'pocketbase';

export const pb = new PocketBase(import.meta.env.VITE_PB_URL);
// SDK default: LocalAuthStore persists to localStorage under key 'pocketbase_auth'
// and auto-syncs across browser tabs via the storage event.
```

### Pattern 2: Client-supplied 15-char idempotent record ID (D-12 resolution)

**What:** Generate a 15-character ID client-side and pass it explicitly as `id` on create; on a 400 response whose `data.id` error code indicates a uniqueness violation, treat the create as already-succeeded (fetch and return the existing record) rather than surfacing an error.
**When to use:** Every create call in `api/*.ts` for collections where retried-create-must-not-duplicate matters (`children` now, `entries` in Phase 2).
**Example:**
```typescript
// src/api/children.ts
// Source: pocketbase.io/docs/api-records/ ("Optional id: String — 15 characters
// string to store as record ID. If not set, it will be auto generated.") — CITED
import { pb } from './client';

// PocketBase's own generator uses a 15-char alphanumeric string; mirror that shape
// client-side (do NOT use crypto.randomUUID() — that's 36 chars and will be rejected).
function generateRecordId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 15; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

export async function createChild(dto: { name: string; birthDate?: string }) {
  const id = generateRecordId();
  try {
    const record = await pb.collection('children').create({ id, ...dto });
    return mapChildRecord(record);
  } catch (err: any) {
    // A retried create with the same client-generated id trips PocketBase's
    // unique constraint on `id` and returns 400 with data.id present.
    if (err?.status === 400 && err?.data?.data?.id) {
      const existing = await pb.collection('children').getOne(id);
      return mapChildRecord(existing);
    }
    throw err;
  }
}
```

### Pattern 3: Migration creating an authenticated-only collection

**What:** A `pb_migrations/*.js` file creating the `children` collection with List/View/Create/Update/Delete rules all set to `@request.auth.id != ""` (any authenticated user of the shared account — not owner-scoped, since there's exactly one household).
**When to use:** Every application collection (`children`, `parents`, `year_configs`).
**Example:**
```javascript
// pb_migrations/1700000000_create_children_collection.js
// Source: pocketbase.io/docs/js-migrations/ and
// pocketbase.io/docs/api-rules-and-filters/ ("Allow only registered users:
// @request.auth.id != \"\"") — CITED
migrate((app) => {
  let collection = new Collection({
    type: 'base',
    name: 'children',
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.id != ""',
    updateRule: '@request.auth.id != ""',
    deleteRule: null, // superuser-only; Phase 1 never hard-deletes (D-16)
    fields: [
      { type: 'text', name: 'name', required: true, max: 200 },
      { type: 'date', name: 'birth_date', required: false },
      { type: 'date', name: 'archived_at', required: false },
    ],
  });
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('children');
  app.delete(collection);
});
```

### Pattern 4: Setting a long-lived auth token duration on the default `users` collection

**What:** A migration explicitly setting `authToken.duration` on the built-in `users` auth collection (do not rely on PocketBase's shipped default, which sources disagree on — 7 or 14 days — and which is too short for "close and reopen the app, stay signed in").
**When to use:** Once, in Phase 1 setup, before the shared account is provisioned.
**Example:**
```javascript
// pb_migrations/1700000005_set_users_token_duration.js
// Source: pocketbase.io/docs/collections/ (Auth collection "Token options") — CITED,
// exact default value LOW confidence (sources disagree 7d vs 14d) — set explicitly
// rather than relying on the default.
migrate((app) => {
  const users = app.findCollectionByNameOrId('users');
  users.authToken.duration = 60 * 60 * 24 * 90; // 90 days, in seconds
  app.save(users);
});
```

### Anti-Patterns to Avoid

- **Relying on PocketBase's default `authToken.duration`:** Undocumented-consistently value (7d vs 14d claims conflict in sources). Set it explicitly via migration.
- **Using `crypto.randomUUID()` as a PocketBase record ID:** 36 characters; PocketBase's `id` field constraint is 15 characters — the create call will 400.
- **Treating CORS as an authorization boundary:** PocketBase's `--origins` flag controls browser CORS headers only; actual access control is the collection API rules (`@request.auth.id != ""`). A misconfigured rule is exploitable regardless of CORS.
- **Expecting `pb.authStore.clear()` to revoke the token server-side:** It only clears the client's local copy. The token remains cryptographically valid until it naturally expires (see Session Model finding) — this is a PocketBase architectural property, not a bug to work around in Phase 1.
- **Storing `entries`/`children` timestamps via PocketBase's `date` field for "date-only" semantics without validation:** PocketBase's `date` type stores a full ISO datetime internally; without app-level zod validation enforcing `YYYY-MM-DD` and stripping any time component, a value like `2026-01-01T23:00:00Z` can silently round-trip and reintroduce Pitfall 2 (timestamp-induced year-boundary bugs).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|--------------|-----|
| Auth token storage/refresh | A custom localStorage token manager | PocketBase SDK's default `LocalAuthStore` | Already handles persistence, cross-tab sync (`storage` event), and exposes `pb.authStore.isValid`/`.onChange()` |
| Per-field validation error mapping | Custom error-parsing logic per form | PocketBase's structured 400 response (`data.<field>.code`/`.message`) | Already field-keyed; the `api/` wrapper just needs to surface `err.data.data` |
| Schema-as-code / migration runner | A hand-rolled SQL migration script + runner | PocketBase's built-in `pb_migrations/*.js` + `--automigrate` | Ships with the binary, tracks applied state in `_migrations`, diffable JS files in git (D-03) |
| CORS handling | A reverse-proxy CORS shim | PocketBase's native `--origins` flag | Built into the serve command; one flag, wildcard support |

**Key insight:** PocketBase's stated design goal is "backend in one file" — most of what a custom Node/Express API would hand-roll (auth, migrations, per-field validation errors, CORS, an admin UI) is already a first-class, documented feature of the binary. The Phase 1 risk is not under-building but over-building a layer PocketBase already provides.

## Common Pitfalls

### Pitfall A: PocketBase JS SDK auto-cancels duplicate in-flight requests

**What goes wrong:** The SDK auto-cancels a pending request when a new request to the same `{HTTP_METHOD} {path}` key is fired before the first resolves — throwing a `ClientResponseError` with `isAbort: true` on the cancelled one [CITED: pocketbase.io/docs (js-sdk request cancellation), cross-checked via GitHub discussion #6687]. If two TanStack Query hooks (or a hook plus a manual refetch) both call `listChildren()` near-simultaneously, one throws an abort error that, if not distinguished from a real failure, can surface as a spurious error toast.
**Why it happens:** Default behavior, undocumented in most quick-start guides; only surfaces under concurrent calls, which single-developer manual testing rarely triggers.
**How to avoid:** In the `api/` wrapper, catch `ClientResponseError` and check `.isAbort` — swallow/ignore aborted requests rather than propagating them as user-facing errors. Alternatively pass an explicit unique `requestKey` (or `null` to disable auto-cancel) per call site where concurrent identical calls are expected and desired.
**Warning signs:** Intermittent "failed to load children" errors that correlate with fast re-renders or multiple mounted components calling the same list endpoint.

### Pitfall B: Two distinct credentials get conflated — `_superusers` vs. the shared `users` account

**What goes wrong:** D-08's manual password-reset path requires the VPS owner to log into the **PocketBase Admin UI as a superuser** (a separate `_superusers` collection record, created at first PocketBase run) and then edit the **`users` collection record** the two parents share. If the household's shared password and the superuser's own admin password are treated as "the same login," a developer can end up either using the parents' shared credential to try to access the Admin UI (which requires superuser, not `users`, auth) or documenting the reset procedure incorrectly.
**Why it happens:** PocketBase's docs describe both collections in similar terms ("Auth collection") and a solo developer/VPS-owner naturally has access to both.
**How to avoid:** Document explicitly, in the plan and in any runbook: two separate credentials exist — (1) the PocketBase superuser account (VPS owner only, Admin UI access, created via `pocketbase superuser create` or first-run setup), and (2) the shared `users` record (both parents, app login only, no Admin UI access). D-08's reset flow uses credential (1) to edit a record in credential (2)'s collection.
**Warning signs:** Confusion during the "provision the shared account" task about which login to use where; a runbook that doesn't name which credential resets which.

### Pitfall C: `pb_data/` (SQLite + migrations ledger) lost on container recreate

**What goes wrong:** PocketBase's applied-migrations state lives in `pb_data/data.db`'s internal `_migrations` table — the same database file that holds all actual application rows. If the Podman container is recreated without a persisted volume mounted at `/pb/pb_data`, every restart looks like a fresh instance: migrations reapply from scratch (harmless, they're idempotent creates) but **all data — the shared account, both parents, every child, every future sick-day entry — is gone.**
**Why it happens:** Easy to get right in `podman run -v ...` the first time and then lose on a later `podman rm && podman run` (without re-adding the flag), an image rebuild that changes the container name, or a quadlet unit missing a `Volume=` line.
**How to avoid:** Treat `/pb/pb_data` as the single most important path in the whole deployment; mount it as a named/host volume explicitly in whatever unit definition (quadlet, compose, bare `podman run`) is chosen, and verify with `podman inspect` that the mount survives a `podman restart` and a full `podman rm`+recreate.
**Warning signs:** Admin UI shows an empty `users` collection after a routine container update; the seeded `parents`/`year_configs` rows are missing.

### Pitfall D: Relying on the default `authToken.duration` for "stay signed in"

**What goes wrong:** ACCT-02 requires the session to survive app restarts without re-login. If the migration in Pattern 4 above is skipped, PocketBase's shipped default token duration (candidate values seen in research: 7 days or 14 days — sources disagree, see Assumptions Log) may expire well within normal usage patterns for a household app opened a few times a week, silently degrading to "log in again" more often than the requirement intends.
**Why it happens:** The default is reasonable for a typical web app session but was not designed for a "log in once per phone, forever" PWA-style shared account.
**How to avoid:** Explicitly set `authToken.duration` via migration (Pattern 4) rather than leaving it at whatever ships. Combine with `pb.authStore.isValid` checks and, if desired later, a periodic `pb.collection('users').authRefresh()` call to extend the session further (documented as safe to call repeatedly).
**Warning signs:** QA reports "I had to log in again" after a period of not opening the app shorter than expected.

## Code Examples

### PocketBase SDK: login, session check, logout

```typescript
// src/api/auth.ts
// Source: pocketbase.io/docs/authentication/ — CITED
import { pb } from './client';

export async function login(email: string, password: string) {
  await pb.collection('users').authWithPassword(email, password);
  // pb.authStore is now populated and persisted (LocalAuthStore -> localStorage)
}

export function getSession() {
  return pb.authStore.isValid ? pb.authStore.record : null;
}

export function logout() {
  // No server-side logout endpoint exists — PocketBase is stateless.
  // This clears only this device's local token; the token itself remains
  // valid server-side until natural expiry (see Session Model finding).
  pb.authStore.clear();
}
```

### PocketBase serve command with restricted CORS origins

```bash
# Source: pocketbase.io GitHub discussions on --origins flag behavior — CITED
# (quote the *.pages.dev wildcard and comma-separated multi-origin syntax)
./pocketbase serve --http=0.0.0.0:8090 \
  --origins="https://careshift.pages.dev,https://*.pages.dev"
```

### Seeding the two `parents` rows and the 2026 `year_configs` row

```javascript
// pb_migrations/1700000004_seed_year_config_2026.js
// Source: pocketbase.io/docs/js-migrations/ (Record creation pattern) — CITED
migrate((app) => {
  const collection = app.findCollectionByNameOrId('year_configs');
  const record = new Record(collection);
  record.set('year', 2026);
  record.set('per_child_limit', 15);
  record.set('per_parent_cap', 35);
  app.save(record);
}, (app) => {
  const collection = app.findCollectionByNameOrId('year_configs');
  const record = app.findFirstRecordByFilter(collection, 'year = 2026');
  if (record) app.delete(record);
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|-------------------|---------------|--------|
| Appwrite Cloud (Frankfurt), documentId-based custom IDs, Appwrite sessions API | Self-hosted PocketBase, 15-char id-based idempotency, stateless JWT sessions | 2026-08-28 (this phase's D-01) | Full rewrite of the auth/data-access layer described in the previous 01-RESEARCH.md; the frontend stack (React/Vite/TanStack Query/zod) is unaffected |
| PocketBase pre-v0.23 global auth settings | PocketBase v0.23+ per-collection `authToken`/`passwordResetToken`/etc. durations, collection-scoped API rules | v0.23.0 (documented PocketBase major refactor) | Any PocketBase guide predating v0.23 that references global "Admin > Settings > Token options" for regular users is stale — durations are now configured per auth collection (as in Pattern 4 above) |

**Deprecated/outdated:**
- `podman generate systemd` — superseded by Podman Quadlets (systemd unit files under `.config/containers/systemd/`) as the recommended way to run Podman containers under systemd, per Podman 4.6+.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|-----------------|
| A1 | PocketBase's shipped default `authToken.duration` for a fresh `users` collection is either 7 days or 14 days (sources disagreed; not independently confirmed against the v0.40.x source or a live instance) | Session Model finding, Pitfall D | Low — mitigated by the explicit-set recommendation (Pattern 4) regardless of what the true default is; only matters if the migration step is skipped |
| A2 | The exact Podman + Traefik routing convention (label-based via Podman socket vs. static/file-provider config, and whether via bare `podman run`, `podman-compose`, or a quadlet unit) | Podman/Traefik deployment finding, System Architecture Diagram | Medium — wrong assumption means writing deploy config that doesn't match how Foundry is already running, requiring rework at deploy time; mitigated by explicitly deferring to "match Foundry's existing pattern," confirmed on the VPS during the deploy task, not at planning time |
| A3 | A client-generated 15-character lowercase-alphanumeric string will always be accepted by PocketBase as a valid `id` value (i.e., PocketBase does not additionally require a specific charset/casing beyond "15 characters string") | Pattern 2 (idempotent create) | Low-Medium — if PocketBase's `id` field validation is stricter than "any 15-char string" (e.g. requires PocketBase's own base62 alphabet), the create call would 400 on the charset rule rather than succeed; first execution task against a real PocketBase instance should smoke-test one `createChild` call before building the full retry-catch pattern on top of it |
| A4 | PocketBase's create-endpoint duplicate-`id` error is specifically a `validation_not_unique`-shaped code nested under `data.id` (the exact code string was not directly quoted from a live error response in this research pass — only the general 400 response shape was confirmed) | Pattern 2 (idempotent create) | Low — the fallback behavior (any 400 with `data.id` present treated as duplicate) is intentionally coded broader than the exact code string, so this doesn't block the pattern, only its precision |

**If this table is empty:** N/A — see entries above; all four are either operationally low-risk or explicitly mitigated by the recommended pattern's own design (fail open toward re-fetching rather than erroring).

## Open Questions

1. **Exact PocketBase `authToken.duration` default for a fresh v0.40.x `users` collection**
   - What we know: it's configurable per-collection, in seconds, with a documented minimum (~10s) and maximum (~3 years/31536000s for the admin/superuser case).
   - What's unclear: the precise out-of-the-box default for a newly-created auth collection in the current version (conflicting 7-day/14-day claims across secondary sources; no primary-source numeric default was located).
   - Recommendation: irrelevant to correctness if Pattern 4's migration is included (explicit is better than relying on the default either way) — but worth a 30-second confirmation (`app.save()` a fresh migration, then inspect the collection's `authToken.duration` in the Admin UI before overriding it) during the first execution task, purely for documentation accuracy.

2. **Whether Foundry VTT's existing Traefik routing uses label-based discovery (Podman socket exposed Docker-API-compatible) or static/file-provider config**
   - What we know: both patterns are viable and documented for Podman+Traefik; Foundry is already running one of them successfully on this VPS.
   - What's unclear: which one, without shell access to the VPS during this research pass.
   - Recommendation: the deploy task (Task 2 per the halted 01-01-PLAN.md) should start by inspecting the existing Traefik config/Foundry container definition on the VPS and mirror it exactly, rather than the planner guessing a convention that then needs to be reconciled with what's already there.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|--------------|-----------|---------|----------|
| Node.js | Frontend build/dev | ✓ | v24.13.0 | — |
| npm | Package install | ✓ | 11.6.2 | — |
| Podman | Local container testing before VPS deploy | ✓ | 3.4.4 (local dev machine; VPS version not verified in this pass) | Docker (also available locally) if Podman parity testing proves inconvenient |
| Docker | Alternative local container tooling | ✓ | 29.6.2 | — |
| PocketBase binary | Local dev server (optional — can point the SPA at a temporary local PocketBase instead of the VPS during development) | ✗ (not installed) | — | Download the release zip per the Dockerfile pattern, or develop against the deployed VPS instance directly over HTTPS |
| Wrangler CLI (Cloudflare) | Optional CLI-driven Pages deploys | ✗ (not installed) | — | Cloudflare Pages git-integration push-to-deploy (connect the GitHub repo in the dashboard) — no CLI required, matches STACK.md's documented fallback |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** PocketBase binary (use git-hosted VPS instance or download on demand), Wrangler CLI (use Cloudflare's dashboard git integration instead).

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|-----------------|---------|---------------------|
| V2 Authentication | yes | PocketBase's built-in `authWithPassword` on the `users` auth collection; password hashing/storage handled entirely server-side by PocketBase (bcrypt-class, not app code) |
| V3 Session Management | yes | JWT-based, stateless by design; explicit `authToken.duration` (Pattern 4); no server-side session table exists to harden further within Phase 1's scope — documented limitation (Pitfall D / D-09), not a gap to "fix" |
| V4 Access Control | yes | Collection API rules (`@request.auth.id != ""`) enforced server-side per PocketBase request — the client never enforces authorization, only reflects it |
| V5 Input Validation | yes | zod schemas (shared client validation + PocketBase's own field-type/required validation server-side) for the date-string format (D-11) and child name/length |
| V6 Cryptography | no (delegated) | PocketBase manages its own token signing secret and password hashing internally; no app-level crypto code to write |

### Known Threat Patterns for PocketBase self-hosted deployments

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|-----------------------|
| Superuser Admin UI exposed on the public internet without additional protection | Elevation of Privilege | Traefik can restrict the Admin UI path/subdomain (e.g. IP allowlist or separate non-public route) — recommend as a deploy-time hardening step, though not explicitly required by CONTEXT.md's Phase 1 scope; flag for the plan to at least consider |
| Overly-permissive collection rules (e.g. leaving a rule `null`→superuser-only when it should be `@request.auth.id != ""`, or vice versa leaving it `""`→public) | Tampering / Information Disclosure | Every migration in Pattern 3 must explicitly set List/View/Create/Update rules — never leave a rule unset and assume the default; `deleteRule: null` is intentional for Phase 1 (no hard delete per D-16) |
| CORS misconfigured as the sole access boundary | Spoofing | CORS (`--origins`) only affects browser-enforced cross-origin reads of responses; it is not a substitute for the collection rules above — a request from curl/Postman ignores CORS entirely |
| Health data (children's names/birthdates, later sick-day entries) transiting a non-EU or third-party-observed path | Information Disclosure | Confirmed by D-01/D-20: self-hosted on the user's own EU VPS, no third-party company in the data path; Traefik terminates TLS on the VPS itself — no CDN/proxy service sees plaintext beyond the user's own infrastructure |

## Sources

### Primary (HIGH confidence)
- `npm view <pkg> version` (live registry queries, 2026-08-28) — all package version numbers in Standard Stack and Package Legitimacy Audit
- `gsd-tools query package-legitimacy check --ecosystem npm ...` (this session) — download counts, publish dates, repo URLs, deprecation flags for all 9 audited packages

### Secondary (MEDIUM confidence — official PocketBase docs, fetched this session)
- https://pocketbase.io/docs/api-records/ — client-supplied `id` field ("15 characters string"), 400 validation error shape
- https://pocketbase.io/docs/authentication/ — statelessness, no logout endpoint, `pb.authStore.clear()`, token invalidation via password change only
- https://pocketbase.io/docs/api-rules-and-filters/ — `@request.auth.id != ""` rule syntax, null vs. `""` rule semantics
- https://pocketbase.io/docs/js-migrations/ — migration file structure, `migrate()`/record creation examples, `--automigrate`, file naming
- https://pocketbase.io/docs/going-to-production/ — official Dockerfile example (`ARG PB_VERSION=0.40.1`), `pb_data` volume, backup-by-copy, systemd/reverse-proxy examples
- https://pocketbase.io/docs/collections/ — auth collection token-duration configurability (exact default not found in this page)

### Tertiary (LOW confidence — WebSearch synthesis, not independently re-confirmed against primary source)
- Default `authToken.duration` numeric value (conflicting 7d/14d claims) — see Assumptions Log A1
- GitHub Discussions (#3173, #2518, #3777, #6687, #6310) on PocketBase record IDs and SDK request-cancellation behavior — corroborate but are community discussion, not docs
- Podman + Traefik routing convention articles (oneuptime.com, blog.hofstede.it, blog.cthudson.com, community.traefik.io threads) — general pattern confirmation only; the specific convention already in use on this user's VPS is unconfirmed (see Open Question 2 / Assumption A2)
- PocketBase Docker/Podman resource-footprint figures (image size ~14-28MB; anecdotal memory concerns in older versions tied to logging) — single-source anecdotes, not benchmarked in this session

## Metadata

**Confidence breakdown:**
- Standard stack (frontend): HIGH — every version live-verified against npm registry today
- Standard stack (PocketBase server binary version): MEDIUM — cited from official docs' own example plus one independent WebSearch cross-check, not `npm view`-style tool-verified (it's a Go binary, not an npm package)
- D-12 (record ID / idempotency) resolution: MEDIUM-HIGH — the core mechanism (`id` as client-suppliable 15-char field, duplicate→400) is directly quoted from official docs; the exact error-code string and full character-set constraint are inferred/broadened, not directly quoted (see A3, A4)
- D-09/D-10 (session model) resolution: HIGH for the architectural facts (stateless, no per-device revocation possible, no logout endpoint) — directly quoted from official docs; MEDIUM-LOW for the specific default duration value (see A1)
- CORS resolution: MEDIUM-HIGH — `--origins` flag and wildcard support corroborated across the JSVM interface docs and multiple community sources; exact multi-origin+wildcard combined syntax not tested against a live instance this session
- Migrations resolution: HIGH — directly quoted code examples from official docs
- Podman/Traefik deployment: LOW-MEDIUM — general patterns are well-documented, but the one fact that matters most (what Foundry already does on this specific VPS) is explicitly unconfirmed and flagged (A2)
- Pitfalls: MEDIUM — auto-cancellation and pb_data-volume-loss pitfalls are grounded in official/primary sources; the two "conflated credentials" and "default token duration" pitfalls are original synthesis from the other verified facts, not independently sourced pitfall write-ups

**Research date:** 2026-08-28
**Valid until:** ~30 days for the frontend stack (stable ecosystem); ~14 days for PocketBase-specific version/behavior claims given its frequent point-release cadence — re-verify the server binary version and any token-duration default before Phase 1 execution if more than two weeks have elapsed.
