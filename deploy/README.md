# CareShift PocketBase — Deploy Runbook

## STATUS: local-first pass (2026-08-28)

**The Foundry VTT / Traefik convention section below is an UNVERIFIED TEMPLATE.**
It was authored without shell access to the Hetzner VPS, per the recorded
decision in `PROJECT.md` ("Phase 1 dev proceeds local-first"). Everything in
this file describing the VPS/Traefik/Podman-quadlet deployment MUST be checked
against the VPS's actual, already-running Foundry VTT container definition and
Traefik provider config before the first real production deploy. Do not treat
`deploy/careshift-pocketbase.container` as ready to run as-is on the VPS.

This pass instead ran PocketBase v0.40.1 as a **local binary** on the developer
machine (`./pocketbase serve`), against which the SPA was built and manually
verified. The VPS deploy, Traefik routing, and Cloudflare Pages publish are
deferred to a follow-up plan — see "Deferred to follow-up plan" below.

## Operational runbook

For day-to-day operations once PocketBase is running — the **manual password
reset** (the v1 recovery mechanism, ACCT-04 / D-08), the lost-phone procedure,
and the `pb_data` backup procedure — see **[`docs/pocketbase-runbook.md`](../docs/pocketbase-runbook.md)**.
This file (`deploy/README.md`) covers build and deploy; the runbook covers what
to do after.

## Two distinct credentials (Pitfall B)

PocketBase has **two separate auth collections that must never be conflated**:

1. **The PocketBase superuser** (`_superusers` collection) — created once via
   `./pocketbase superuser upsert <email> <password>` (or the first-run setup
   URL). This is the **VPS owner's own credential**, used only to sign in to
   the Admin UI at `/_/`. It is never shared with the household.
2. **The shared `users` record** — one row in the built-in `users` auth
   collection, created via the Admin UI (or, as done in this local-first pass,
   directly via `POST /api/collections/users/records`). This is the household
   credential **both parents** use to sign in to the app. It has no Admin UI
   access.

D-08's manual password-reset path uses credential (1) to edit a record in
credential (2)'s collection, from the Admin UI.

## Observed `authToken.duration` default (closes Open Question 1)

Before applying the `1756400000_users_token_duration.js` migration, the
freshly-created `users` collection's observed default was:

```
authToken.duration = 432000   // 5 days, in seconds
```

This was confirmed by starting a fresh local PocketBase v0.40.1 instance
without the migration present, then reading the `users` collection's
`authToken` config via `GET /api/collections/users` as the superuser. Neither
of the two candidate values (7 or 14 days) that 01-RESEARCH.md's sources
disagreed on was correct — the actual default is 5 days, far too short for
"log in once per phone, stay in" (ACCT-02). This confirms the decision to set
it explicitly via migration rather than relying on the shipped default; after
the migration is applied, `authToken.duration = 7776000` (90 days).

## Observed record-ID behaviour (closes 01-RESEARCH.md Assumptions A3 / A4)

Smoke-tested against the local PocketBase v0.40.1 instance on 2026-08-29,
after plan 01-03 Task 1's three collection migrations were applied, before
`src/api/children.ts` was built on top:

- **Client-supplied `id` is honoured verbatim (A3).** `POST
  /api/collections/children/records` with a body carrying
  `"id": "smoke000000test"` (a 15-character lowercase-alphanumeric string)
  returned a record whose `id` was exactly `smoke000000test` — not a
  regenerated value. A client-generated 15-char id is a usable idempotency
  key; no `client_token` side column is needed (D-12 resolves to option a).

- **Duplicate `id` on create returns a structured 400 (A4).** Repeating the
  identical create returned:

  ```
  HTTP 400
  {"data":{"id":{"code":"validation_not_unique","message":"Value must be unique."}},"message":"Failed to create record.","status":400}
  ```

  The exact per-field code string is **`validation_not_unique`**, nested at
  `data.id.code`. `src/api/errors.ts` `isDuplicateId()` is written against
  this shape (status 400 AND `data.id` present, with the `validation_not_unique`
  code as the precise check), keeping the broader `status === 400 && data.id`
  fallback 01-RESEARCH.md recommends so a future PocketBase version drift
  degrades to a correct retry rather than a thrown error.

- **The `year_configs.year` unique index is enforced.** A second `POST` for
  `year = 2026` returned the same `validation_not_unique` 400, keyed on
  `data.year`.

- **Empty optional date columns round-trip as `""`, not `null`.** PocketBase
  returns `"birth_date": ""` / `"archived_at": ""` for an unset optional
  `date` field, so `src/api/map.ts` normalises `""` (and `undefined`) to
  `null` on the way to the `Child` DTO (D-11 / D-18: never an empty string,
  never today's date).

The throwaway `children` row was deleted as the superuser immediately after
(`DELETE .../records/smoke000000test` → 204, follow-up GET → 404); the
`children` collection is back to zero rows.

## entries collection (Phase 2, plan 02-01)

The `entries` collection (`pb_migrations/1756400900_create_entries.js`) holds one
row per sick-day episode. Its shape was decided at plan 02-01 Task 1 and then
proven against the running local PocketBase v0.40.1 by
`scripts/verify-entries-collection.sh` before any app code was built on it —
same "verify against the live instance" discipline this file already applies to
the Phase 1 duplicate-id finding.

**Column-shape decision — Option A (recommended), 2026-09-02:**

| Column | Type | Notes |
|--------|------|-------|
| `child` | `relation` → `children` (`pbc_3789154723`) | `maxSelect 1`, `minSelect 1`, `required`, `cascadeDelete: false` |
| `parent` | `relation` → `parents` (`pbc_1812161152`) | same options |
| `start_date` | `date` | bare `"YYYY-MM-DD"` written; app-level zod enforces the date-only shape, `src/api/map.ts` `nullableYmd` strips the datetime suffix on read |
| `end_date` | `date` | same |
| `note_status` | `text` (max 20) | enum `not_needed`/`pending`/`received` enforced only in `src/schemas/entry.ts` — no column `pattern`, no `select` field, so a 4th state stays a one-line schema edit (D-03) |
| `submission_status` | `text` (max 20) | enum `not_submitted`/`submitted`/`reimbursed`, same rule |
| `comment` | `text` (max 2000), optional | |
| `created` / `updated` | `autodate` | |

Indexes: `idx_entries_child_start` on `(child, start_date)`, `idx_entries_start`
on `(start_date)`.

**All five API rules** are assigned explicitly to `@request.auth.id != ""` —
including `deleteRule`, which is **GRANTED** here (contrast `children` /
`parents` / `year_configs`, where delete is `null`) because episodes are
hard-deleted from the app (LOG-07 / D-22). The five rule values as the server
reports them:

```
listRule   = @request.auth.id != ""
viewRule   = @request.auth.id != ""
createRule = @request.auth.id != ""
updateRule = @request.auth.id != ""
deleteRule = @request.auth.id != ""
```

**Observed live behaviour (resolves 02-RESEARCH.md A1 and A2 / Open Question 1):**

- **A1 — the plain-object `relation` field form works.** `{ type: 'relation',
  name, required, collectionId, cascadeDelete, maxSelect, minSelect }` was
  accepted by the v0.40.1 JS migration verbatim; `GET /api/collections/entries`
  reports `child` and `parent` as `"type":"relation"` with the correct
  `collectionId` and `"cascadeDelete":false`. **No `new RelationField({...})`
  fallback was needed.**
- **A2 — a bare `"YYYY-MM-DD"` string round-trips through a *required* `date`
  column.** An authenticated `POST` with `start_date: "2026-03-04"` /
  `end_date: "2026-03-06"` succeeded; the follow-up `GET` returned
  `"2026-03-04 00:00:00.000Z"` / `"2026-03-06 00:00:00.000Z"` — first ten
  characters byte-identical to what was sent, exactly like the optional
  `children.birth_date`. **The `text`-column fallback (Option B) was not
  needed.**
- **Unauthenticated access is refused.** `GET` of the list returns HTTP 200 with
  an empty `items` array (PocketBase applies a non-null `listRule` as a row
  filter, identical to `children`), `GET` of a known record id returns 404, and
  `POST` / `PATCH` / `DELETE` are all 4xx.
- **`deleteRule` works for the household.** An authenticated `DELETE` of a row
  returns 204 and the follow-up `GET` is 404.

### Running the probe

```bash
./pocketbase serve --http=127.0.0.1:8090 --origins="http://localhost:5173" &
# a superuser is needed only for the probe's schema inspection + throwaway-user setup:
./pocketbase superuser upsert <email> <password>
PB_SUPERUSER_EMAIL=<email> PB_SUPERUSER_PASSWORD=<password> \
  ./scripts/verify-entries-collection.sh
```

The probe creates and deletes its own throwaway `users` record and `entries`
row; it leaves no residue. On the deployed VPS instance, run it with that
instance's real superuser credentials once the Phase 2 migration is applied.

## config writes: parents rename + year_configs upsert (Phase 3, plan 03-05)

Plan 03-05 added the write half of the config seam (`upsertYearConfig`,
`renameParent` in `src/api/config.ts`). Its duplicate-year recovery branch and
the parents rename both depended on two assumptions inferred from migration
source but never exercised live (03-RESEARCH.md A4/A5) — `scripts/verify-config-writes.sh`
closes both against the running local PocketBase v0.40.1 instance, on
2026-09-13, using a throwaway `users` (household) session — not the superuser,
whose token bypasses API rules entirely and so cannot exercise `updateRule` /
`createRule` / `deleteRule` at all.

**A5 resolved — `parents.updateRule` genuinely allows a household `display_name`
update.** An authenticated (non-superuser) `PATCH` of `parents/parent000000001`
returned HTTP 200 and the new value round-tripped on the follow-up `GET`. Not
just "the migration source declares this rule" — a real, non-privileged
session exercised it and it worked.

**A4 resolved — the duplicate-year rejection matches the assumed shape
exactly.** Creating a second `year_configs` row for a year that already has
one (2026, from the seed migration) returned:

```
HTTP 400
{"data":{"year":{"code":"validation_not_unique","message":"Value must be unique."}},"message":"Failed to create record.","status":400}
```

This is the same `validation_not_unique` code family, on the `year` field
this time, as the Phase 1 duplicate-`id` finding above. `src/api/errors.ts`'s
`isDuplicateField(e, field)` checks only that `status === 400` and
`data.<field>` is present (not the specific code string), so this observed
shape needed no code change — the assumption held exactly, confirming
`upsertYearConfig`'s duplicate-year recovery branch (re-read + update on this
exact rejection) is sound against the real server, not just against a
hand-written test double.

**Bonus finding — `year_configs.deleteRule` (withheld, `null`) refuses an
authenticated household delete with HTTP 403**, and the row is still present
on a follow-up `GET` afterward. This was not one of A4/A5 but closes the live
half of T-03-19 (deletion elevation-of-privilege) — the static guard test
(`src/guards/configApiSurface.test.ts`) only proves no SDK delete call exists
in the app; this probe proves the server itself refuses one even if a caller
tried.

### Running the probe

```bash
./pocketbase serve --http=127.0.0.1:8090 --origins="http://localhost:5173" &
./pocketbase superuser upsert <email> <password>
PB_SUPERUSER_EMAIL=<email> PB_SUPERUSER_PASSWORD=<password> \
  ./scripts/verify-config-writes.sh
```

The probe restores the `parents` row's `display_name` to its original value
before it exits, and both `year_configs` assertions are rejections that
mutate nothing — a re-run is idempotent. On the deployed VPS instance, run it
with that instance's real superuser credentials once the Phase 3 migrations
are applied.

## CORS is a browser control, not the access boundary

`--origins` on the PocketBase serve command controls which browser origins
receive CORS headers on cross-origin requests. It is **not** an authorization
boundary — a request sent without a browser (curl, Postman, a malicious
script running server-side) ignores CORS entirely. The actual access control
is the collection API rules (`@request.auth.id != ""`), added per-collection
in plan 01-03. Task 1 (this pass) sets `--origins` to the local dev origin
only (`http://localhost:5173`); Task 2 (deferred) widens this to the
Cloudflare Pages production origin and the `*.pages.dev` preview wildcard once
those exist.

## Admin UI hardening (T-01-02)

The PocketBase Admin UI (`/_/` path) is the highest-privilege surface in the
system and must not be exposed on the public subdomain without restriction.
**Deferred — needs VPS**: once Traefik routes the real subdomain, add an IP
allowlist or basic-auth middleware on the `/_/` path, using whatever
middleware form the VPS's existing Traefik config already uses. Not
applicable to the local-first pass (PocketBase is only reachable at
`127.0.0.1:8090` on the developer's own machine).

## Backup procedure

`pb_data/` is a single SQLite database file plus its WAL/SHM siblings. Backup
is a host-local copy of that directory — **never** a copy to a third-party
sync service or object store (D-20; this is GDPR Art. 9 special-category
child health data). On the VPS this means a local `cp -r` or `rsync` to
another path on the same host (or another host under the same operator's
control), not Dropbox/iCloud/S3/etc.

## Resource contention with Foundry VTT (T-01-06)

PocketBase will run on the smallest Hetzner tier alongside an existing Foundry
VTT instance. PocketBase is a single Go binary with an embedded SQLite database
and a minimal idle footprint — that lightweight profile is precisely why it was
chosen over Appwrite's multi-container stack (D-01). Given that, resource
contention (one service starving the other of memory or CPU) is accepted as an
operational watch item rather than mitigated in code: after the first real
deploy, and again after Phase 2 adds sick-day entry volume, watch VPS
memory/CPU (and Foundry's responsiveness during a session) and move PocketBase
to its own tier if headroom gets tight. This paragraph is the documentation the
`accept` disposition for T-01-06 requires.

## Local development (this pass)

PocketBase runs as a plain local binary, not yet containerized/deployed:

```bash
./pocketbase serve --http=127.0.0.1:8090 --origins="http://localhost:5173"
```

`pocketbase` (the downloaded binary) and `pb_data/` are both gitignored —
they are local runtime artifacts, not source.

### Environment variables — manual step required

**This environment's own permission configuration blocks the agent from
writing any `.env*` file** (a `Read(.env.*)` deny rule in the global Claude
Code settings cascades to a write refusal, by design — see
`01-01-SUMMARY.md` "Deviations from Plan" for the full explanation). As a
result, `.env.example` and `.env.local` — both listed as deliverables in
`01-01-PLAN.md` — were **not created** in this pass. Create them yourself:

`.env.example` (commit this, no real values):
```
VITE_PB_URL=
PB_SSH_HOST=
```

`.env.local` (gitignored, your own machine only):
```
VITE_PB_URL=http://127.0.0.1:8090
PB_SSH_HOST=
```

Until `.env.local` exists, export `VITE_PB_URL` in your shell before running
`npm run dev` / `npm run build` / `npm test` — Vite's env loader gives
existing shell environment variables priority over `.env` files, so this is
functionally equivalent for local development:

```bash
export VITE_PB_URL=http://127.0.0.1:8090
npm run dev
```

`PB_SSH_HOST` has no value yet — it names the Hetzner VPS SSH target, which
is part of the deferred VPS-provisioning work below.

## Deferred to follow-up plan

The following still need to happen, in order, before Phase 1's success
criteria (two real phones, over the public internet) can be verified:

1. **Provision the Hetzner VPS side**: DNS A/AAAA record for the chosen
   PocketBase subdomain, non-interactive SSH access from the developer
   machine, and on-VPS inspection of Foundry VTT's existing Podman/Traefik
   convention (per this file's "UNVERIFIED TEMPLATE" warning above).
2. **Deploy PocketBase to the VPS**: build the `Dockerfile` image, reconcile
   `deploy/careshift-pocketbase.container` against Foundry's actual
   convention, bring it up behind Traefik with a real Let's Encrypt
   certificate, and re-create the two credentials there (they do NOT carry
   over from local dev — the local `pb_data` is a throwaway dev database).
3. **Re-run Task 1's deferred acceptance criteria** against the real VPS
   instance: the `pb_data` volume survives `podman stop && podman rm` +
   recreate from the unit, and the health/auth checks pass over public HTTPS.
4. **Execute Task 2 in full** (currently entirely skipped in this pass):
   create the Cloudflare Pages project, add `public/_redirects` and
   `.nvmrc`, widen PocketBase's `--origins` to the Pages production +
   preview-wildcard origins, and confirm sign-in from a real phone on mobile
   data.
