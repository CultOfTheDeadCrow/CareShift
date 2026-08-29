# CareShift PocketBase — Operational Runbook

This is the operational companion to `deploy/README.md`. That file covers how
PocketBase is built and deployed; this file covers what to do once it is
running — above all, **"we forgot the password."**

For v1 there is no automated email recovery: self-hosted PocketBase ships with
no mail sender, and configuring SMTP was deliberately deferred
(`01-CONTEXT.md` D-08). The reset path below **is** the recovery mechanism.

---

## The two credentials — never let them blur

PocketBase has two completely separate logins. Conflating them is the
predictable mistake here (`01-RESEARCH.md` Pitfall B), so be precise:

| | **PocketBase superuser** | **Shared `users` record** |
|---|---|---|
| Collection | `_superusers` | `users` (built-in auth collection) |
| Who holds it | The VPS owner, alone | Both parents |
| What it opens | The Admin UI at `/_/` — the full administrative surface | The CareShift app login screen, and nothing else |
| Created | At first PocketBase run (`pocketbase superuser upsert …` or the first-run setup URL) | Once, via the Admin UI (or a one-off `POST /api/collections/users/records`) |
| Reaches the Admin UI? | Yes | **No** — it has no administrative access at all |

D-08's reset flow uses the **superuser** credential to edit a record that
belongs to the **shared `users`** account. The superuser is the tool; the
`users` record is the thing being changed. They are never the same password
and never interchangeable.

---

## Password reset — the v1 recovery procedure

Follow this when the shared app password is lost or forgotten. You need the
**superuser** credential and nothing else.

1. Open the PocketBase **Admin UI** at `https://<pocketbase-subdomain>/_/`
   (the `/_/` path — its exact hostname is recorded in `deploy/README.md`).
2. Sign in as the **superuser**. If the superuser password is *also* lost, run
   `pocketbase superuser upsert <email> <new-password>` on the VPS host (shell
   access as the VPS owner) to set a fresh one, then sign in.
3. In the left sidebar, open the **`users`** collection.
4. Find the **single** account row by the **account's email address** — this
   is the "recovery email" ACCT-04 refers to. There is only one `users` row;
   the email is just how you confirm you have the right one.
5. Edit that row, set a **new password** in the password field, and save.
6. Communicate the new password to the other parent **out of band** (in
   person, a phone call, a password manager share — not committed anywhere,
   not in this repo).

**After the reset:** changing the password invalidates every existing auth
token for that account, so **both phones will be signed out and must sign in
again** with the new password. This is expected, not a fault — it is also
exactly what makes the reset double as the lost-phone procedure below.

---

## Lost or stolen phone

Signing out from the app only clears the token on the device doing the
signing-out. PocketBase issues **stateless tokens and has no per-device
revocation** (`01-RESEARCH.md` Session Model) — there is no "this phone only"
kill switch to reach for.

The only lever that invalidates a token you no longer physically control is to
invalidate **every** token for the account at once, and the **password reset
above already does that**. So:

- **Lost phone → run the password reset procedure.** The lost device's token
  stops working the moment the password changes; the remaining parent signs in
  again with the new password.
- A dedicated in-app **"sign out all devices"** action is **deferred**
  (`01-CONTEXT.md` Deferred Ideas). Until it exists, the password reset is the
  procedure to use.

---

## Backups

The **entire** application state is the persisted **`pb_data/` volume** (the
SQLite database file plus its WAL/SHM siblings). Backing CareShift up means
taking a copy of that one directory — nothing else in the deployment holds
data.

- Take the copy with the container **stopped**, or via the online-backup
  mechanism the PocketBase production docs describe (`Settings → Backups` in
  the Admin UI, or `POST /api/backups`).
- This file contains **children's names and birthdates** and, from Phase 2,
  **sick-day records** — GDPR Art. 9 special-category (health) data. The backup
  copy **must not leave infrastructure the household operator controls**: no
  Dropbox, iCloud, Google Drive, S3, or any third-party sync service or paste
  bin (D-20). A `cp`/`rsync` to another path on the same host, or to another
  host under the same operator's control, is the ceiling.

---

## What lives where

| Concern | Where it is documented / defined |
|---|---|
| Container unit, image build, Podman/quadlet convention | `deploy/README.md` + `deploy/careshift-pocketbase.container` |
| Traefik route, TLS, the PocketBase subdomain hostname | `deploy/README.md` |
| Allowed browser origins (`--origins`) | `deploy/README.md` |
| Admin UI (`/_/`) exposure restriction | `deploy/README.md` ("Admin UI hardening") |
| Database schema and seed data | `pb_migrations/*.js` |
| Which migrations have been applied | the `_migrations` table **inside `pb_data/data.db`** |

Two consequences of that last row:

- **Pending migrations apply on container boot.** Deploying new schema means
  shipping a new `pb_migrations/` file and restarting the container.
- **The applied-migrations ledger lives in the same file as the data.**
  Restoring an old `pb_data/` volume also rolls the schema back to whatever
  state that backup was taken in — a restore is a full point-in-time restore of
  schema *and* rows together, not just data.

---

## See also

- `deploy/README.md` — build, deploy, Traefik, origins, Admin UI hardening,
  and the deferred VPS-provisioning checklist.
- `01-CONTEXT.md` D-08 — why v1 has no automated email recovery.
- `01-RESEARCH.md` — Session Model finding, Pitfall B (the two credentials),
  Pitfall C (losing the persisted volume).
