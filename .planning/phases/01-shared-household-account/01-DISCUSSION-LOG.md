# Phase 1: Shared Household Account - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-08-27
**Phase:** 1-Shared Household Account
**Areas discussed:** Backend platform & architecture shape, Shared-account auth & recovery, Date-only storage & irreversible data conventions, Children management semantics

---

## Backend platform & architecture shape

### Lock the backend platform

| Option | Description | Selected |
|--------|-------------|----------|
| Appwrite Cloud, Frankfurt | Confirm the PROJECT.md decision; EU-hosted BaaS, built-in Auth + Databases, no custom API server. Flag research docs + CLAUDE.md stack table as stale. | ✓ |
| Reconsider Supabase | Reopen the decision; research docs already assume it; would need PROJECT.md changed. | |
| Self-hosted Appwrite (EU VPS) | Full data ownership, no free-tier limits, but you run the server. | |

**User's choice:** Appwrite Cloud, Frankfurt
**Notes:** PROJECT.md / ROADMAP / STATE win over the research docs and the CLAUDE.md stack table (which describe Supabase + a custom thin API server). Those docs are now stale — captured as a deferred doc-update task.

### How is the Appwrite schema version-controlled?

| Option | Description | Selected |
|--------|-------------|----------|
| appwrite.json + Appwrite CLI | Schema in repo, `appwrite push` applies it; reproducible, git-reviewable. | ✓ |
| Console-only + markdown doc | Faster to start, drift-prone, not reproducible. | |
| Setup script (node-appwrite SDK) | Full control, but you maintain the script. | |

**User's choice:** appwrite.json + Appwrite CLI

### How thin is the api/ portability seam over the Appwrite SDK?

| Option | Description | Selected |
|--------|-------------|----------|
| Plain api/ module wrapping the SDK | src/api/*.ts is the only place `appwrite` is imported; hooks/components never touch it; app-owned DTO types. | ✓ |
| SDK directly in TanStack Query hooks | Less code now, SDK leaks throughout, backend swap spread everywhere. | |
| Wrapper but expose Appwrite types | DTOs are Models.Document shapes; some coupling remains. | |

**User's choice:** Plain api/ module wrapping the Appwrite SDK

### Deploy a live URL in Phase 1 or stay local until Phase 4?

| Option | Description | Selected |
|--------|-------------|----------|
| Deploy bare SPA to Cloudflare Pages now | Real HTTPS URL, no service worker / PWA yet; both parents can sign in on their own phones (the Phase 1 success criteria). | ✓ |
| Local / LAN only until Phase 4 | Dev server / tunnel for two-device testing; first deploy in Phase 4. | |
| Deploy + minimal manifest | Deploy now plus a basic icon+name manifest, defer service worker. | |

**User's choice:** Deploy a bare SPA to Cloudflare Pages now

---

## Shared-account auth & recovery

### How is the one shared account created and its first password set?

| Option | Description | Selected |
|--------|-------------|----------|
| Provisioned once in the Appwrite console | App has a login screen only, no signup UI ever; password shared out-of-band. | ✓ |
| One-time in-app signup screen | More UI to build and guard for a one-time action. | |
| Seed script creates the account | Reproducible, but credentials handling needs care. | |

**User's choice:** Provisioned once in the Appwrite console

### How does the ACCT-04 recovery email map onto the account?

| Option | Description | Selected |
|--------|-------------|----------|
| Login email IS the recovery email | Appwrite's built-in password-reset emails the account address; needs an SMTP sender (Cloud default acceptable). | ✓ |
| Separate recovery email attribute | Distinct field; Appwrite recovery still keys off account email, so needs custom handling. | |
| No email — saved recovery code | No email dependency; diverges from ACCT-04 as written. | |

**User's choice:** Login email IS the recovery email

### Multiple device sessions — what ships in Phase 1?

| Option | Description | Selected |
|--------|-------------|----------|
| Per-device sign-out only | Concurrent sessions; sign-out ends only the current device; "sign out everywhere" later. | ✓ |
| Per-device + "sign out everywhere" | Also add deleteSessions; PITFALLS 17 lists this under polish, not Phase 1. | |
| Single active session | Rejected by the roadmap — parents fight over the session. | |

**User's choice:** Per-device sign-out only

### Session longevity

| Option | Description | Selected |
|--------|-------------|----------|
| Effectively never (long-lived, persisted) | Appwrite ~1yr default; SDK persists session; re-login only after expiry / sign-out / iOS wipe. | ✓ |
| Long-lived with a hard cap (~90 days) | A bit more safety on a lost phone; re-login every few months. | |
| You decide | — | |

**User's choice:** Effectively never (long-lived session, persisted)

---

## Date-only storage & irreversible data conventions

### How are calendar dates stored (Appwrite has no DATE type)?

| Option | Description | Selected |
|--------|-------------|----------|
| String attribute, "YYYY-MM-DD", size 10 | Plain strings end to end; zod regex + real-date check; no timezone can shift a date. | ✓ |
| Appwrite datetime pinned to noon UTC | Fights the type; one careless read reintroduces drift. | |
| Integer "days since epoch" | Compact but unreadable in the console; conversion on every read/write. | |

**User's choice:** String attribute, "YYYY-MM-DD", size 10

### Who generates document IDs?

| Option | Description | Selected |
|--------|-------------|----------|
| Client-generated UUIDs as the document ID | Retried create = no-op/409, never a duplicate (PITFALLS 10/11). Children now, entries later. | ✓ |
| Appwrite auto-generated IDs (ID.unique()) | Simpler calls, but a dropped-response retry can create a duplicate. | |

**User's choice:** Client-generated UUIDs as the document ID

### Server updated_at — Appwrite system fields or custom attributes?

| Option | Description | Selected |
|--------|-------------|----------|
| Use Appwrite's $createdAt / $updatedAt | Server-maintained, can't be forged, queryable; wrapper maps into DTOs; future 409 guard compares last-seen $updatedAt. | ✓ |
| Add explicit updated_at / created_at attributes | Redundant with system fields; must remember to set on every write; drift risk. | |

**User's choice:** Use Appwrite's $createdAt / $updatedAt

### How much of the per-year limits model ships in Phase 1?

| Option | Description | Selected |
|--------|-------------|----------|
| Create the collection + seed the current year, no UI | year_configs {year, perChildLimit, perParentCap}; seed 2026 = 15/35; editing UI is Phase 3. | ✓ |
| Just define the schema, seed later | appwrite.json includes it but Phase 1 seeds nothing. | |
| Collection + seed + a read-only display | Also surface current limits read-only before Phase 3. | |

**User's choice:** Create the collection + seed the current year, no UI

---

## Children management semantics

### How is removal modeled?

| Option | Description | Selected |
|--------|-------------|----------|
| Soft-delete via an archived flag/timestamp | archived_at on the child; hidden from active pickers, document persists so history resolves the name. | ✓ |
| Hard delete + denormalize child name onto entries | Actually delete the row; entries copy the name; renames won't fix old entries. | |

**User's choice:** Soft-delete via an archived flag/timestamp

### Can an archived child be restored?

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — "Archived" section with an un-archive action | Cheap (clears the flag); forgiving of mistakes. | ✓ |
| No restore in v1 — archive is one-way from the UI | Less UI; only reappears via the console. | |

**User's choice:** Yes — show archived children with an "un-archive" action

### Optional birthdate behaviour in Phase 1 (age-out deferred to v2)

| Option | Description | Selected |
|--------|-------------|----------|
| Nullable "YYYY-MM-DD" string, stored and editable, no logic | Captured for later; Phase 1 does nothing with it. | ✓ |
| Nullable, plus show the child's current age read-only | Same storage plus an "age 7" display. | |

**User's choice:** Nullable "YYYY-MM-DD" string, stored and editable, no logic

### How are the two parents modeled, and does any surface in Phase 1?

| Option | Description | Selected |
|--------|-------------|----------|
| Two fixed rows in a parents collection, seeded in Phase 1, names editable later | Stable IDs; no editing UI in Phase 1; entries reference a stable parent ID. | ✓ |
| Hard-coded enum 'a' \| 'b' with display names in app config | No collection; changing a name is a code/deploy or a settings field. | |
| Defer entirely to Phase 2 | Phase 1 doesn't touch parents at all. | |

**User's choice:** Two fixed rows in a parents collection, seeded in Phase 1, names editable later

---

## Claude's Discretion

- Repo layout (monorepo with `shared/` vs. single package) — `api/` seam and shared zod types are the only hard structural constraints.
- Router choice (TanStack Router vs. React Router) and whether Tailwind is used.
- Exact zod schema file location and the `TZ=America/Los_Angeles` test setup.
- Login screen UX, password-strength hinting, login rate-limiting beyond Appwrite defaults.
- `parents` seed placeholder names and how/whether they get edited before Phase 3.

## Deferred Ideas

- Update the stale research docs + `.claude/CLAUDE.md` stack tables to reflect the Appwrite decision (run `/gsd-docs-update`).
- "Sign out all devices" action for a lost phone (PITFALLS 17) — later/polish.
- Stale-edit 409 guard using the client's last-seen `$updatedAt` — Phase 2/3 or polish.
- Rename parent display names in-app — could ride with the Phase 3 Settings screen.
- Age-12 eligibility (per-sick-date check, "eligible through <date>", end-of-eligibility notice) — v2, AGE-01..03.
- Read-only display of current limits before Phase 3 — considered and dropped from Phase 1 scope.
- Custom SMTP provider for recovery emails — only if the Appwrite Cloud default sender proves unreliable.
