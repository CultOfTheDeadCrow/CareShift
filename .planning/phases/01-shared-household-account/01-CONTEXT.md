# Phase 1: Shared Household Account - Context

**Gathered:** 2026-08-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 1 stands up the EU-hosted backend and the one shared household account, and
locks the data-model decisions that are expensive to reverse.

**In scope:**
- Appwrite Cloud (Frankfurt) project: Auth + Databases, schema defined as `appwrite.json`.
- One shared account (email + password), provisioned once in the Appwrite console.
- Login screen; persistent session across app restarts on each device; sign-out reachable
  from any screen that ends the current device's session.
- Concurrent device sessions on the one credential (signing in on phone B does not sign
  phone A out).
- Password reset through the account's email (Appwrite built-in recovery flow).
- Children management: add (name, optional birthdate), rename, set/change/clear birthdate,
  soft-remove (archive) with the record preserved, restore an archived child, see the list.
- `src/api/*` wrapper module over the Appwrite SDK; framework-agnostic app-owned DTO types.
- Bare SPA deployed to Cloudflare Pages (real HTTPS URL) — **no** service worker / PWA yet.
- Collections + conventions locked for later phases: date-as-string columns, client-generated
  UUID document IDs, Appwrite `$createdAt`/`$updatedAt`, year-scoped `year_configs`
  (seeded 2026 = 15/35), two seeded `parents` rows.

**Out of scope (later phases):**
- Any sick-day logging / entries CRUD (Phase 2).
- Quota counting, the overview grid, alerts, limits-editing UI (Phase 3).
- Service worker, offline viewing, install prompt, update flow, PWA manifest polish (Phase 4).
- Age-12 eligibility logic / "ages out" display (v2 — AGE-01..03).
- "Sign out all devices", stale-edit 409 guard, password-strength UI hardening (later/polish).

</domain>

<decisions>
## Implementation Decisions

### Backend Platform & Architecture

- **D-01:** Backend is **Appwrite Cloud, Frankfurt region**. Confirms `PROJECT.md` Key
  Decisions over the research docs (`STACK.md`, `ARCHITECTURE.md`, `SUMMARY.md`) and the
  `.claude/CLAUDE.md` stack table, which all still describe **Supabase + a custom thin API
  server**. Those documents are now stale on the backend choice and the "one thin JSON API
  service + SQLite" architecture — see Deferred Ideas for the doc-update follow-up.
  — **Reversibility:** costly — undoing means re-hosting the database and re-implementing
  auth on another provider; acceptable because it is the confirmed project decision.
- **D-02:** No custom backend service. Appwrite provides Auth and Databases directly; the
  client talks to Appwrite over its SDK.
- **D-03:** Appwrite schema (collections, attributes, indexes, permissions) lives in an
  `appwrite.json` in the repo and is applied with the Appwrite CLI (`appwrite push`).
  Reproducible against a fresh project; reviewable in git. No console-only clickops as the
  source of truth.
  — **Reversibility:** reversible.
- **D-04:** `src/api/*.ts` is the **only** place the Appwrite SDK is imported. It exposes
  plain async functions (`listChildren`, `createChild`, `updateChild`, `archiveChild`,
  `restoreChild`, `login`, `logout`, `getSession`, …). Hooks (TanStack Query) and components
  never import `appwrite` directly. DTOs are app-owned TypeScript types, not Appwrite
  `Models.Document` shapes — the wrapper maps Appwrite documents (including `$id`,
  `$createdAt`, `$updatedAt`) into app types.
  — **Reversibility:** costly — the seam exists specifically so a later backend swap or
  Capacitor tweak touches one folder; letting the SDK leak defeats that.
- **D-05:** Phase 1 deploys a **bare SPA to Cloudflare Pages** (push-to-deploy from the
  repo) so both parents can sign in on their own phones — the literal Phase 1 success
  criteria. No service worker, no PWA manifest work, no offline behaviour — all deferred to
  Phase 4 so the shell that gets precached later is the finished one.
- **D-06:** API calls use absolute Appwrite endpoint URLs from env vars; browser-only APIs
  stay behind a `platform/` module — keeps a later Capacitor wrapper cheap (per `PROJECT.md`
  Constraints).

### Auth & Recovery

- **D-07:** The single shared account is **provisioned once in the Appwrite console**
  (email + password). The app ships a **login screen only** — no signup UI, ever. The
  password is shared between the two parents out-of-band.
  — **Reversibility:** reversible.
- **D-08:** The account's **login email is also the recovery email**. ACCT-04 is satisfied
  by Appwrite's built-in password-recovery flow (`account.createRecovery` →
  `account.updateRecovery`), which emails a reset link to the account address. No separate
  "recovery email" attribute. Requires an email/SMTP sender configured for the Appwrite
  project (the Appwrite Cloud default sender is acceptable for MVP; a custom SMTP is
  optional). The recovered credentials work on both phones (they share the one account).
  — **Reversibility:** costly — moving to a separate recovery-email field later means
  custom handling around Appwrite's account-email-keyed recovery.
- **D-09:** **Concurrent device sessions** on the one credential. Appwrite supports this
  natively; signing in on a second device does not invalidate the first. The sign-out
  control (reachable from any screen) ends **only the current device's session**
  (`account.deleteSession('current')`). A "sign out all devices" action is **not** in
  Phase 1 (deferred — see PITFALLS 17, listed there for a later/polish phase).
- **D-10:** **Long-lived, persisted session.** Rely on Appwrite's default session lifetime
  (~1 year) and the SDK's browser session persistence. Closing and reopening the app lands
  on the household's data with no re-entry. Re-login only after expiry, explicit sign-out,
  or an iOS storage wipe (expected — see PITFALLS 14, addressed in Phase 4).

### Date-Only Storage & Irreversible Data Conventions

- **D-11:** Calendar dates are stored as **`"YYYY-MM-DD"` strings** (Appwrite `string`
  attribute, size 10) end to end — DB attribute, api/ DTO, and client all keep the string.
  Appwrite has no `DATE` type; its `datetime` is a full ISO timestamp and is **not used**
  for calendar dates. Validation is a zod schema: `/^\d{4}-\d{2}-\d{2}$/` **plus** a
  real-calendar-date check. In Phase 1 this covers `children.birth_date`; Phase 2 applies
  the identical pattern to `entries.start_date` / `entries.end_date`.
  — **Reversibility:** one-way — migrating away from a timestamp representation later means
  auditing every record near a year boundary (PITFALLS 2); this decision exists to avoid
  that. Choosing the string type up front is the cheap path.
- **D-12:** **Client-generated UUIDs** are passed as the Appwrite `documentId` on every
  create (not `ID.unique()`). A retried create hits the same ID → 409 / no-op, never a
  duplicate row (PITFALLS 10, 11). Applies to `children` in Phase 1 and `entries` in
  Phase 2.
  — **Reversibility:** costly — changing the ID strategy later touches every create call
  site and any stored cross-references.
- **D-13:** Use Appwrite's server-maintained **`$createdAt` / `$updatedAt`** system fields
  rather than custom timestamp attributes. The api/ wrapper surfaces them as
  `createdAt` / `updatedAt` on app DTOs. A future cheap stale-edit guard compares the
  client's last-seen `$updatedAt` and returns 409 if the document moved on.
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
  active) on the child document. Archived children are hidden from active pickers and (in
  Phase 3) the overview grid, but the document persists so history and past-year counts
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

- **D-20:** EU-hosted data only (Appwrite Cloud Frankfurt). **No analytics, no third-party
  fonts, no error-tracking that captures request bodies, no non-EU service** touches this
  data — it is GDPR Art. 9 special-category data (PITFALLS 18). Self-host any fonts. Keep
  the dependency list minimal. Every collection query is scoped to the account even though
  there is only one today.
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
- Login screen UX, password-strength hinting, and any login rate-limiting beyond Appwrite's
  built-in protections.
- `parents` seed placeholder names and how/whether they get edited before Phase 3.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project decisions & scope (authoritative)
- `.planning/PROJECT.md` — Key Decisions table is **authoritative** on the backend
  (Appwrite Cloud, Frankfurt), the shared-login model, per-year configurable limits, and
  the recovery-email decision. Constraints section defines the PWA/static-SPA/`platform/`
  and EU-residency rules.
- `.planning/REQUIREMENTS.md` — ACCT-01..05 and CHILD-01..05 are the Phase 1 requirements;
  §"Out of Scope" and §"v2 Requirements" bound what must not be built.
- `.planning/ROADMAP.md` — Phase 1 section, especially **"Carries irreversible decisions"**
  (date-only columns, per-year limits rows, shared-account auth + recovery email, EU
  residency, client UUIDs + `updated_at`) and the four success criteria.
- `.planning/STATE.md` — §"Accumulated Context / Decisions" notes that SUMMARY.md predates
  the Appwrite decision and PROJECT.md wins.

### Pitfalls this phase must design against
- `.planning/research/PITFALLS.md` — Pitfall **2** (timestamps vs. date-only), **5**
  (hard-coded / retroactively mutable limits), **10** (LWW / version columns), **11**
  (duplicate retried creates / UUID keys), **17** (shared-account auth, sessions,
  recovery), **18** (health-data leakage / non-EU infra). Also §"Pitfall-to-Phase Mapping"
  and the §"Looks Done But Isn't" checklist rows for TZ, recovery, and data footprint.

### Architecture — use with the Appwrite caveat
- `.planning/research/ARCHITECTURE.md` — the **component layering** (presentational →
  route pages → data hooks → framework-agnostic `api/` module), the **portable `api/`
  seam** rationale, "counts computed on read, never stored", the **data model** section
  (`children`, `entries`, `year_configs`, `parents`, `settings` — attribute shapes still
  relevant), and §"Suggested Build Order" items 1–2. **Ignore** its "one thin JSON API
  service + SQLite" / Hono / better-sqlite3 server recommendation — superseded by Appwrite
  (D-01, D-02).
- `.planning/research/STACK.md` — frontend stack (React 19, Vite 8, TypeScript, TanStack
  Query, vite-plugin-pwa, date-fns, zod) is current. **Ignore** all Supabase / RLS /
  Cloudflare-keep-alive-cron content — Appwrite Cloud does not pause and is not Supabase.
- `.planning/research/SUMMARY.md` — context only; its stack and phase-structure sections
  predate both the Appwrite decision and this roadmap.

### Docs that need updating (not a blocker for Phase 1)
- `.claude/CLAUDE.md` — the "Technology Stack" / "TL;DR — The Recommended Stack" tables and
  the Supabase/auth/backend sections contradict D-01. Flagged for a `/gsd-docs-update`
  pass; downstream agents should trust `PROJECT.md` + this CONTEXT over the CLAUDE.md stack
  tables where they disagree.

</canonical_refs>

<code_context>
## Existing Code Insights

Greenfield repository — only `.planning/` and `.claude/` exist, no `src/`, no
`package.json`, no codebase maps. Phase 1 scaffolds the project from scratch.

### Reusable Assets
- None (no code yet).

### Established Patterns
- None in code. The patterns this phase must *establish* for later phases: the `src/api/*`
  Appwrite-SDK seam (D-04), date-as-string + zod validation (D-11), client-UUID document
  IDs (D-12), `appwrite.json` schema-as-code (D-03).

### Integration Points
- New Appwrite Cloud project (Frankfurt) — Auth + Databases.
- New Cloudflare Pages project wired to the repo for push-to-deploy (D-05).
- Env vars for the Appwrite endpoint + project ID (and Cloudflare build config).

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

</specifics>

<deferred>
## Deferred Ideas

- **Update the stale research + CLAUDE.md docs** to reflect the Appwrite decision — run
  `/gsd-docs-update` (or a targeted edit) so `STACK.md`, `ARCHITECTURE.md`, `SUMMARY.md`,
  and the `.claude/CLAUDE.md` stack tables stop recommending Supabase + a custom API
  server. Not required to plan/build Phase 1, but do it before it misleads a later phase.
- **"Sign out all devices" action** — for a lost phone (PITFALLS 17). Later/polish phase.
- **Stale-edit 409 guard** using the client's last-seen `$updatedAt` (D-13) — nice-to-have,
  Phase 2/3 or polish.
- **Rename parent display names** in-app — could ride along with the Phase 3 Settings
  screen; not Phase 1.
- **Age-12 eligibility** (store DOB → compare per sick date, "eligible through <date>"
  display, end-of-eligibility notice) — v2, AGE-01..03. Phase 1 only stores the birthdate.
- **Read-only display of current limits** before Phase 3 — considered and dropped from
  Phase 1 scope (D-14); Phase 3 owns all limits UI.
- **Custom SMTP provider** for recovery emails instead of the Appwrite Cloud default sender
  — only if deliverability of the default sender proves unreliable.

</deferred>

---

*Phase: 1-Shared Household Account*
*Context gathered: 2026-08-27*
