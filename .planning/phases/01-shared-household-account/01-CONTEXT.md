# Phase 1: Shared Household Account - Context

**Gathered:** 2026-08-27
**Updated:** 2026-08-28 — backend decision changed (Appwrite Cloud → self-hosted PocketBase)
**Status:** Ready for planning (replan required — prior 01-01/01-02 plans assumed Appwrite)

<domain>
## Phase Boundary

Phase 1 stands up the EU-hosted backend and the one shared household account, and
locks the data-model decisions that are expensive to reverse.

**In scope:**
- Self-hosted PocketBase (single Go binary + embedded SQLite) running in a Podman
  container on the user's existing Hetzner VPS, behind the VPS's existing Traefik
  reverse proxy on a new subdomain.
- One shared account (email + password) in PocketBase's `users` auth collection,
  provisioned once via the PocketBase Admin UI.
- Login screen; persistent session across app restarts on each device; sign-out
  reachable from any screen that ends the current device's local session.
- Concurrent device sessions on the one credential (signing in on phone B does not
  sign phone A out).
- Password reset for v1 is a **manual** path (see D-08) — no automated email required.
- Children management: add (name, optional birthdate), rename, set/change/clear birthdate,
  soft-remove (archive) with the record preserved, restore an archived child, see the list.
- `src/api/*` wrapper module over the PocketBase JS SDK; framework-agnostic app-owned DTO
  types.
- Bare SPA deployed to Cloudflare Pages (real HTTPS URL) — **no** service worker / PWA yet.
- Collections + conventions locked for later phases: date-as-string columns, a resolved
  record-ID/idempotency strategy (see Claude's Discretion / Research), PocketBase's
  `created`/`updated` system fields, year-scoped `year_configs` (seeded 2026 = 15/35), two
  seeded `parents` rows.

**Out of scope (later phases):**
- Any sick-day logging / entries CRUD (Phase 2).
- Quota counting, the overview grid, alerts, limits-editing UI (Phase 3).
- Service worker, offline viewing, install prompt, update flow, PWA manifest polish (Phase 4).
- Age-12 eligibility logic / "ages out" display (v2 — AGE-01..03).
- "Sign out all devices", stale-edit 409 guard, password-strength UI hardening (later/polish).
- Automated SMTP-based password-recovery email (deferred — see D-08 and Deferred Ideas).

</domain>

<decisions>
## Implementation Decisions

### Backend Platform & Architecture

- **D-01 (CHANGED 2026-08-28):** Backend is **self-hosted PocketBase**, running as a
  container on the user's existing **Hetzner VPS** (smallest available tier, already
  running Foundry VTT). This **supersedes** the prior Appwrite Cloud (Frankfurt) decision.
  — **Why changed:** Appwrite Inc. is US-incorporated (Delaware); while Appwrite Cloud can
  pin project *data* to Frankfurt, the *company* remains subject to the US CLOUD Act — the
  same structural caveat as Supabase/AWS/GCP. Self-hosting removes any third-party company
  from the data path entirely, which is a stronger fit for GDPR Art. 9 child health data.
  Self-hosted Appwrite was considered and rejected: its multi-container Docker stack
  (API + MariaDB + Redis + storage/functions runtime, 2+ CPU / 4GB+ RAM recommended) risks
  resource contention on the smallest VPS tier alongside a running Foundry VTT instance.
  PocketBase (single static binary, embedded SQLite, minimal idle footprint) is the
  resource-appropriate choice.
  — **Reversibility:** costly — undoing means re-hosting the database and re-implementing
  auth elsewhere; this is the confirmed decision after evaluating the alternative.
- **D-02:** No custom backend service beyond PocketBase itself. PocketBase provides Auth
  and a REST + realtime data API directly; the client talks to it over the `pocketbase`
  JS SDK.
- **D-03 (CHANGED):** Schema lives as **PocketBase migrations** (`pb_migrations/*.js`,
  PocketBase's native schema-as-code mechanism — JS files that run automatically on
  server startup) committed to the repo. Reproducible against a fresh instance; reviewable
  in git. No console-only clickops as the source of truth. (Supersedes the prior
  `appwrite.json` / `appwrite push` mechanism — no longer applicable.)
  — **Reversibility:** reversible.
- **D-04:** `src/api/*.ts` is the **only** place the PocketBase SDK is imported. It exposes
  plain async functions (`listChildren`, `createChild`, `updateChild`, `archiveChild`,
  `restoreChild`, `login`, `logout`, `getSession`, …). Hooks (TanStack Query) and components
  never import `pocketbase` directly. DTOs are app-owned TypeScript types, not raw
  PocketBase record shapes — the wrapper maps PocketBase records (including `id`, `created`,
  `updated`, `collectionId`/`collectionName`) into app types.
  — **Reversibility:** costly — the seam exists specifically so a later backend swap or
  Capacitor tweak touches one folder; letting the SDK leak defeats that.
- **D-05:** Phase 1 deploys a **bare SPA to Cloudflare Pages** (push-to-deploy from the
  repo) so both parents can sign in on their own phones — the literal Phase 1 success
  criteria. No service worker, no PWA manifest work, no offline behaviour — all deferred to
  Phase 4 so the shell that gets precached later is the finished one. The backend now lives
  on a separate origin (the new PocketBase subdomain via Traefik) rather than an Appwrite
  Cloud endpoint — PocketBase's CORS settings must allow the Cloudflare Pages production
  origin **and** the `*.pages.dev` preview origin.
- **D-06:** API calls use an absolute PocketBase endpoint URL (the new subdomain) from env
  vars; browser-only APIs stay behind a `platform/` module — keeps a later Capacitor
  wrapper cheap (per `PROJECT.md` Constraints).
- **D-21 (NEW):** PocketBase runs in a **Podman container** on the Hetzner VPS, matching
  how Foundry VTT is already deployed there, and is routed through the VPS's existing
  **Traefik** reverse proxy on a new subdomain (exact hostname to be supplied by the user
  at deploy time — Task 2/provisioning, not a planning-time value). Traefik terminates TLS
  (Let's Encrypt) for the new subdomain the same way it already does for Foundry's.
  — **Reversibility:** reversible — container + proxy config, no data implications.

### Auth & Recovery

- **D-07:** The single shared account is **provisioned once via the PocketBase Admin UI**
  (email + password, in the `users` auth collection). The app ships a **login screen
  only** — no signup UI, ever. The password is shared between the two parents out-of-band.
  — **Reversibility:** reversible.
- **D-08 (CHANGED — was Appwrite's built-in recovery flow):** **No automated email-based
  recovery in v1.** Self-hosted PocketBase has no default mail sender (unlike Appwrite
  Cloud); the user explicitly chose to skip configuring SMTP for v1 rather than set up a
  transactional-email provider or relay. ACCT-04 ("the account has one recovery email that
  can be used to reset a lost password") is satisfied via a **manual path**: if the
  password is lost, the VPS owner resets it directly through the **PocketBase Admin UI**
  (superuser access, already available since they run the VPS). The account's email
  address is still the identifying "recovery email" referenced by ACCT-04 — there is just
  no self-service automated flow triggered from the app in v1.
  — **Reversibility:** reversible — automated SMTP recovery can be added later without a
  data migration (see Deferred Ideas).
- **D-09:** **Concurrent device sessions** on the one credential — PocketBase issues an
  auth token per login; multiple devices holding independent tokens simultaneously is the
  default behavior, so signing in on a second device does not sign the first one out.
  **Per-device sign-out semantics need research** (flagged below) — PocketBase's
  token-based auth does not have a direct equivalent to Appwrite's server-side
  `deleteSession('current')`; "sign out" in v1 may mean the client clears its locally
  stored token, with the token remaining cryptographically valid until natural expiry
  unless a stronger revocation approach is found during research. A "sign out all devices"
  action (which PocketBase can support by rotating the auth collection's token signing
  secret) is **not** in Phase 1 — deferred, matching the prior plan.
- **D-10:** **Long-lived, persisted session** — rely on the PocketBase SDK's default
  browser-storage session persistence and a configured token duration long enough that
  closing and reopening the app does not require re-login. **Exact token-TTL configuration
  and refresh behavior need research** (flagged below) — PocketBase's default auth-token
  lifetime and refresh mechanics differ from Appwrite's ~1-year session default and must be
  explicitly configured to match the desired "log in once, stay in" UX.

### Date-Only Storage & Irreversible Data Conventions

- **D-11:** Calendar dates are stored as **`"YYYY-MM-DD"` strings** end to end — DB field,
  api/ DTO, and client all keep the string. PocketBase has no dedicated `DATE` type (its
  `date` field type stores a full ISO datetime internally); validation is a zod schema:
  `/^\d{4}-\d{2}-\d{2}$/` **plus** a real-calendar-date check, same as before. In Phase 1
  this covers `children.birth_date`; Phase 2 applies the identical pattern to
  `entries.start_date` / `entries.end_date`.
  — **Reversibility:** one-way — migrating away from a timestamp representation later means
  auditing every record near a year boundary; this decision exists to avoid that.
- **D-12 (RESEARCH NEEDED — was "client-generated UUIDs as Appwrite documentId"):**
  PocketBase auto-generates its own record IDs (historically a fixed-length, e.g.
  15-character, alphanumeric format) rather than accepting arbitrary client-supplied UUIDs
  the way Appwrite's `documentId` parameter did. **The researcher must confirm current
  PocketBase behavior** — whether a client-supplied ID is accepted as-is, and if so under
  what length/format constraint — and resolve the idempotent-retry pattern accordingly:
  either (a) a client-supplied ID that fits PocketBase's constraints, or (b) PocketBase's
  own generated ID plus a separate client-generated, unique `client_token` field used to
  detect/no-op a retried create. Applies to `children` in Phase 1 and `entries` in
  Phase 2. This is a **locked requirement to resolve before Phase 1 planning finalizes** —
  the retried-create-must-not-duplicate guarantee (PITFALLS 10, 11) is non-negotiable; only
  the mechanism is open.
  — **Reversibility:** costly — changing the ID/idempotency strategy later touches every
  create call site and any stored cross-references.
- **D-13:** Use PocketBase's server-maintained **`created` / `updated`** system fields
  (the PocketBase equivalent of Appwrite's `$createdAt`/`$updatedAt`) rather than custom
  timestamp attributes. The api/ wrapper surfaces them as `createdAt` / `updatedAt` on app
  DTOs. A future cheap stale-edit guard compares the client's last-seen `updated` value and
  returns a conflict if the record moved on.
  — **Reversibility:** reversible — a custom attribute can be added later if needed.
- **D-14:** **Per-year limits model, locked now.** Phase 1 creates a `year_configs`
  collection shaped `{ year (int, unique), perChildLimit (int), perParentCap (int) }` and
  **seeds one row for 2026: `perChildLimit = 15`, `perParentCap = 35`**. No editing UI and
  no read surface in Phase 1 — the Settings screen and CONF-01..04 belong to Phase 3.
  Nothing in application code may carry `15` or `35` as a literal (PITFALLS 5).
  — **Reversibility:** one-way — a single global/mutable limits row silently rewrites what
  past-year overviews show; reconstructing which limits applied to each historical year
  after the fact is a manual audit. Year-keyed rows from the start avoid it.
- **D-15:** The two parents are modelled as a **`parents` collection with exactly two
  fixed rows**, seeded in Phase 1 with stable IDs and placeholder display names. No parent
  add/remove ever; renaming the display names is not in Phase 1 (could land with Phase 3
  settings). Phase 2 `entries` reference a stable `parent` ID; Phase 3's grid renders two
  parent columns.
  — **Reversibility:** costly — entries created in Phase 2 will reference these IDs;
  changing the representation afterward is a data migration.

### Children Management

- **D-16:** Removal is a **soft-delete**: an `archived_at` `"YYYY-MM-DD"` string (null when
  active) on the child record. Archived children are hidden from active pickers and (in
  Phase 3) the overview grid, but the record persists so history and past-year counts
  still resolve the child's name. No hard delete of children.
  — **Reversibility:** reversible.
- **D-17:** Archived children are **restorable from the UI** — a small "Archived" section
  (or toggle) on the Children screen lists them with an un-archive action that clears
  `archived_at`. Re-adding a same-named child instead creates a separate record.
- **D-18:** **Birthdate is optional and inert in v1.** Nullable `"YYYY-MM-DD"` string;
  can be added, changed, or cleared at any time. Phase 1 performs **no** logic on it — no
  eligibility checks, no age display, no "ages out" text (v2, AGE-01..03). It is captured
  purely for later use.
- **D-19:** Child name is required; rename is always allowed and immediately reflected
  everywhere the child is shown (names are referenced by ID, not copied).

### Privacy / Infra Constraints (carried from PROJECT.md, reaffirmed for Phase 1)

- **D-20 (STRENGTHENED):** EU-hosted data only — now satisfied by **self-hosted
  PocketBase on the user's own Hetzner VPS** rather than a third-party Cloud vendor, which
  removes even the corporate-jurisdiction caveat that applied to Appwrite Cloud. **No
  analytics, no third-party fonts, no error-tracking that captures request bodies, no
  non-EU service** touches this data — it is GDPR Art. 9 special-category data
  (PITFALLS 18). Self-host any fonts. Keep the dependency list minimal.
  — **Reversibility:** one-way in practice — a third-party script or non-EU host that has
  already received sick-day data cannot un-receive it.

### Claude's Discretion

- Repo layout (monorepo with `shared/` for zod schemas + `src/` for the client, vs. a
  single package) — planner/researcher may choose; the `api/` seam (D-04) and shared zod
  types (D-11) are the only hard structural constraints.
- Router choice (TanStack Router vs. React Router) and whether Tailwind is used — both are
  "optional" in `CLAUDE.md`; pick per standard practice for ~4 routes.
- Exact zod schema file location and the `TZ`-shifted test setup (e.g. running Vitest under
  `TZ=America/Los_Angeles`) — recommended but mechanics are open.
- Login screen UX, password-strength hinting, and any login rate-limiting beyond
  PocketBase's built-in protections.
- `parents` seed placeholder names and how/whether they get edited before Phase 3.
- Whether PocketBase runs via a bare `podman run` unit, a `podman-compose` file, or a
  systemd-managed Podman quadlet — pick whatever matches how Foundry is already managed on
  the VPS, for operational consistency.

### Research Needed (must be resolved during Phase 1 research, before or during planning)

- **PocketBase record-ID / idempotent-create strategy** (D-12) — confirm current
  constraints on custom record IDs, and design the retried-create-safe pattern accordingly.
- **PocketBase auth-token session model** (D-09, D-10) — confirm default token TTL, refresh
  mechanics, and what "sign out this device only" can realistically mean without
  server-side per-device session revocation. Confirm the SDK's default browser persistence
  is adequate for "log in once, stay in" across app restarts.
- **PocketBase CORS configuration** for a Cloudflare Pages origin + `*.pages.dev` previews
  (D-05).
- **PocketBase migrations mechanics** (D-03) — exact `pb_migrations/*.js` authoring pattern,
  and how migrations apply against a self-hosted instance on container start/restart.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project decisions & scope (authoritative)
- `.planning/PROJECT.md` — Key Decisions table is **authoritative** on the backend
  (self-hosted PocketBase on the user's Hetzner VPS, superseding Appwrite Cloud), the
  shared-login model, per-year configurable limits. Constraints section defines the
  PWA/static-SPA/`platform/` and EU-residency rules.
- `.planning/REQUIREMENTS.md` — ACCT-01..05 and CHILD-01..05 are the Phase 1 requirements;
  ACCT-04 is satisfied via the manual admin-reset path in v1 (D-08), not an automated
  email flow. §"Out of Scope" and §"v2 Requirements" bound what must not be built.
- `.planning/ROADMAP.md` — Phase 1 section, especially **"Carries irreversible decisions"**
  (date-only columns, per-year limits rows, shared-account auth, EU residency, the
  record-ID/idempotency strategy once resolved) and the four success criteria.
- `.planning/STATE.md` — §"Accumulated Context / Decisions" notes the backend decision was
  reopened and superseded on 2026-08-28.
- `.planning/phases/01-shared-household-account/01-01-SUMMARY.md` — the halted-plan record
  explaining why Appwrite Cloud was rejected and what triggered this context update.

### Pitfalls this phase must design against
- `.planning/research/PITFALLS.md` — Pitfall **2** (timestamps vs. date-only), **5**
  (hard-coded / retroactively mutable limits), **10** (LWW / version columns), **11**
  (duplicate retried creates / ID keys — now a PocketBase-specific research question, D-12),
  **17** (shared-account auth, sessions, recovery), **18** (health-data leakage / non-EU
  infra). Also §"Pitfall-to-Phase Mapping" and the §"Looks Done But Isn't" checklist rows
  for TZ, recovery, and data footprint.

### Architecture — treat with the PocketBase caveat (supersedes the earlier Appwrite caveat)
- `.planning/research/ARCHITECTURE.md` — the **component layering** (presentational →
  route pages → data hooks → framework-agnostic `api/` module), the **portable `api/`
  seam** rationale, "counts computed on read, never stored", the **data model** section
  (`children`, `entries`, `year_configs`, `parents`, `settings` — attribute shapes still
  relevant). **Ignore** both its original "one thin JSON API service + SQLite" / Hono
  recommendation AND the interim Appwrite-specific SDK/console details — superseded twice
  now, first by D-01 (original), then by this update (D-01 changed again).
- `.planning/research/STACK.md` — frontend stack (React 19, Vite 8, TypeScript, TanStack
  Query, vite-plugin-pwa, date-fns, zod) is current and backend-agnostic — still applies.
  **Ignore** all Supabase/RLS/Appwrite-specific content.
- `.planning/research/SUMMARY.md` — context only; predates both backend decisions.

### Docs that need updating (not a blocker for Phase 1)
- `.claude/CLAUDE.md` — the "Technology Stack" tables still describe Supabase, and no
  version of it has ever described PocketBase. Flagged for a `/gsd-docs-update` pass;
  downstream agents should trust `PROJECT.md` + this CONTEXT over the CLAUDE.md stack
  tables where they disagree.

</canonical_refs>

<code_context>
## Existing Code Insights

Greenfield repository — only `.planning/` and `.claude/` exist, no `src/`, no
`package.json`, no codebase maps. Phase 1 scaffolds the project from scratch. (No Appwrite
SDK code was ever written — the phase halted at the Task 1 decision checkpoint before any
scaffolding, so there is nothing to unwind.)

### Reusable Assets
- None (no code yet).

### Established Patterns
- None in code. The patterns this phase must *establish* for later phases: the `src/api/*`
  PocketBase-SDK seam (D-04), date-as-string + zod validation (D-11), a resolved
  record-ID/idempotency strategy (D-12, research needed), PocketBase migrations as
  schema-as-code (D-03).

### Integration Points
- New PocketBase instance in a Podman container on the existing Hetzner VPS.
- New Traefik route/subdomain on the VPS's existing reverse proxy (D-21).
- New Cloudflare Pages project wired to the repo for push-to-deploy (D-05), with CORS
  configured on PocketBase for the Pages origin(s).
- Env vars for the PocketBase endpoint URL.

</code_context>

<specifics>
## Specific Ideas

- Collections to exist after Phase 1: `children` (name, birth_date?, archived_at?),
  `parents` (2 seeded rows: id, display_name), `year_configs` (year, perChildLimit,
  perParentCap — seeded 2026 = 15/35). `entries` and `settings` come in later phases but
  their shape is already sketched in `ARCHITECTURE.md`.
- The api/ wrapper should already expose `entries`-style helpers' *neighbours* cleanly so
  Phase 2 only adds `entries.ts`, not a refactor.
- Test setup should include a `TZ=America/Los_Angeles` run of the date-string validation /
  helpers so drift is caught from the first phase (PITFALLS 2, "Looks Done But Isn't").
- PocketBase deployment should mirror however Foundry VTT is already run on the VPS
  (Podman) for operational consistency — same container engine, ideally the same
  Traefik-label-based routing convention.

</specifics>

<deferred>
## Deferred Ideas

- **Update the stale research + CLAUDE.md docs** to reflect the PocketBase decision — run
  `/gsd-docs-update` (or a targeted edit) so `STACK.md`, `ARCHITECTURE.md`, `SUMMARY.md`,
  and the `.claude/CLAUDE.md` stack tables stop recommending Supabase (and now also stop
  describing the interim Appwrite decision). Not required to plan/build Phase 1, but do it
  before it misleads a later phase.
- **Automated SMTP-based password recovery** — add a transactional-email provider (or the
  user's own SMTP relay) once deliverability/setup time is worth it; v1 uses the manual
  admin-reset path (D-08) instead.
- **"Sign out all devices" action** — for a lost phone (PITFALLS 17), via rotating the auth
  collection's token secret. Later/polish phase.
- **Stale-edit conflict guard** using the client's last-seen `updated` value (D-13) —
  nice-to-have, Phase 2/3 or polish.
- **Rename parent display names** in-app — could ride along with the Phase 3 Settings
  screen; not Phase 1.
- **Age-12 eligibility** (store DOB → compare per sick date, "eligible through <date>"
  display, end-of-eligibility notice) — v2, AGE-01..03. Phase 1 only stores the birthdate.
- **Read-only display of current limits** before Phase 3 — considered and dropped from
  Phase 1 scope (D-14); Phase 3 owns all limits UI.

</deferred>

---

*Phase: 1-Shared Household Account*
*Context gathered: 2026-08-27*
*Context updated: 2026-08-28 — backend decision changed from Appwrite Cloud to self-hosted PocketBase*
