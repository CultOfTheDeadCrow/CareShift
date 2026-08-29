# Phase 1 — PocketBase API Coverage Matrix

**Generated:** 2026-08-28 (supersedes the 2026-08-27 Appwrite matrix in full — that backend decision was reversed, see 01-CONTEXT.md D-01)
**Surfaces:** `pocketbase` JS SDK 0.28.x (browser), PocketBase server binary v0.40.x (REST + Admin UI + `pb_migrations` JS runtime), the `serve` command's flags
**Default posture:** INTEGRATE. Every OPT-OUT below carries an explicit reason — an OPT-OUT without a reason is an un-decided hole, not a decision.

> **Seam rule for every INTEGRATE row:** the SDK is constructed in `src/api/client.ts` and imported from there. No other file in the repository imports the SDK package (D-04), enforced by the lint rule added in plan 01-01 Task 3.

## Auth — the `users` collection

| Capability | Decision | Reason |
|---|---|---|
| `collection('users').authWithPassword(email, password)` | INTEGRATE | ACCT-01. The one login path. PocketBase is stateless, so a second device's login mints an independent token and cannot displace the first (D-09) |
| `pb.authStore.isValid` / `pb.authStore.record` | INTEGRATE | ACCT-02. The auth gate's session probe, surfaced as `getSession()`; an invalid or absent token maps to `null`, never to a thrown error |
| `pb.authStore.clear()` | INTEGRATE | ACCT-05. This *is* sign-out — PocketBase has no logout endpoint, so ending a device's session is a local storage erase and nothing more |
| `LocalAuthStore` (SDK default persistence) | INTEGRATE | ACCT-02. Persists the token to browser storage and syncs across tabs via the storage event; explicitly kept rather than replaced by a custom token manager |
| `authToken.duration` on the `users` collection (via migration) | INTEGRATE | ACCT-02 / D-10. Set explicitly to 90 days; the shipped default is not relied on (sources disagree: 7 or 14 days, RESEARCH A1) and either is too short to "log in once per phone, stay in". |
| `collection('users').authRefresh()` | OPT-OUT | A 90-day token makes an explicit refresh call pointless in Phase 1 and it adds a request on every app open. RESEARCH notes it is safe to call repeatedly, so it stays a cheap later addition. |
| `collection('users').requestPasswordReset()` / `confirmPasswordReset()` | OPT-OUT | D-08: no mail sender ships with self-hosted PocketBase and SMTP is deliberately unconfigured for v1, so this queues an undeliverable email. ACCT-04 is met by the superuser Admin-UI reset (runbook). |
| `collection('users').requestVerification()` / `confirmVerification()` | OPT-OUT | Verification is a signup-flow concern. The one account is provisioned once by the household's VPS owner (D-07) — no untrusted registrant to verify, and it needs the same absent mail sender. |
| `collection('users').requestEmailChange()` / `confirmEmailChange()` | OPT-OUT | Changing the account email changes the address ACCT-04 keys the reset on, with no in-app safety net and no mail sender to confirm it. Done from the Admin UI if ever needed |
| `collection('users').create()` (signup) | OPT-OUT | **Never.** D-07: the app ships a login screen only, forever. Fenced by prohibition P3 in plan 01-02 and by an acceptance criterion that greps the source for any registration affordance |
| `collection('users').authWithOAuth2()` / `listAuthMethods()` | OPT-OUT | Would place a third-party identity provider in the path of GDPR Art. 9 child health data (D-20) for zero benefit on one shared credential |
| OTP auth (`requestOTP` / `authWithOTP`) | OPT-OUT | Delivery requires the mail sender D-08 declined to configure, and a one-time code to a shared mailbox is not a meaningful second factor for two people sharing one credential |
| MFA (`authWithPassword` + `mfaId` challenge flow) | OPT-OUT | A credential deliberately shared by two people cannot carry a per-person second factor. Compensating controls: 16+ char password, built-in login rate limiting, restricted Admin UI route (T-01-01/02). |
| `impersonate()` (superuser acting as a user) | OPT-OUT | A superuser-only debugging affordance with no product use here, and it would put a second path to household data behind the admin credential |
| Rotating the auth collection's token secret ("sign out all devices") | OPT-OUT | Deferred (01-CONTEXT.md). Invalidates every device at once — the casual-use failure D-09 exists to prevent. Runbook lost-phone procedure, via password reset, not an in-app button. |

## Records API — application collections

| Capability | Decision | Reason |
|---|---|---|
| `collection('children').getFullList({ sort })` | INTEGRATE | CHILD-05. Sorted by name ascending with a deterministic secondary sort so both phones render the same order and a refetch does not reshuffle ties |
| `collection('children').create({ id, ...data })` | INTEGRATE | CHILD-01, CHILD-02. `id` is always a client-generated 15-character value from `src/api/ids.ts` — never left to auto-generation, because the supplied id *is* the idempotency key (D-12) |
| `collection('children').getOne(id)` | INTEGRATE | The duplicate-as-success recovery path: a retried create re-reads the row the first attempt already wrote, so a retry is a no-op rather than a second child |
| `collection('children').update(id, data)` | INTEGRATE | CHILD-03 (rename, set / change / clear birthdate) and CHILD-04 (archive and restore, which write and clear `archived_at`) |
| `collection('children').delete(id)` | OPT-OUT | Removal is a soft archive (D-16) so later years' claims still resolve the child's name. The collection grants no delete rule, so this is refused server-side, not just declined by the client. |
| `collection('parents').getFullList()` | INTEGRATE | Read of the two seeded rows. No write surface in Phase 1 — D-15 forbids add and remove permanently, and renaming rides with Phase 3's settings |
| `collection('year_configs').getFirstListItem(filter)` | INTEGRATE | Read of a year's limits row, shaped now so Phase 3 adds the editing surface rather than the read path (D-14) |
| Writes to `year_configs` from the app | OPT-OUT | D-14 scopes all limits UI, including a read-only display, to Phase 3. The 2026 row is created by a seed migration; the app does not write it |
| `getList()` pagination (`page` / `perPage`) | INTEGRATE | Bound only — an explicit page bound is set rather than relying on a default. A single household will not approach it. |
| `cursor`-style or multi-page pagination | OPT-OUT | One household's children fit far inside a single page; paging would be untestable dead code |
| `filter` expressions | INTEGRATE | Used for the year lookup on `year_configs`. The active/archived split is a null check on `archived_at`, partitioned client-side from one fetch and asserted in tests |
| `expand` (relation resolution) | OPT-OUT | Cross-collection links are resolved by ID in application code. Phase 2's entries will reference parent and child IDs as plain values, which keeps the seam portable (D-04) |
| Batch / transactional record API | OPT-OUT | Every write in this phase is a single record. The seeds are three rows written by migrations, which need no batching |
| File-field upload / `getFileUrl()` | OPT-OUT | No attachments in v1 — the doctor's-note status is a flag, not a scan (REQUIREMENTS.md DOC-01). Adding file storage would put child health documents on disk with a whole second access-control surface |
| Per-record ownership rules (`@request.auth.id = user`) | OPT-OUT | There is exactly one principal — the household. Owner-scoped rules would model a distinction that does not exist; the collection-level auth check is the entire access model (RESEARCH Sec. Domain V4). |

## Realtime

| Capability | Decision | Reason |
|---|---|---|
| `collection('children').subscribe('*')` | OPT-OUT | ACCT-03 wants changes after sync, not instantly: met by refetch on mount and focus (also the Phase 4 cache path). A socket adds reconnect/backoff for 2 users; RESEARCH calls it a clean later add. |
| `pb.realtime.unsubscribe()` / connection lifecycle | OPT-OUT | Follows from the row above — nothing subscribes |

## Server configuration and schema tooling

| Capability | Decision | Reason |
|---|---|---|
| `pb_migrations/*.js` (`migrate(up, down)`) | INTEGRATE | D-03. The schema source of truth, committed to git, applied on container boot. Each migration carries a reverse function so a mistake is undoable without hand-editing the database |
| `--automigrate` (enabled by default on the prebuilt binary) | INTEGRATE | Keeps the Admin UI and the committed files from diverging: a change made through the console generates a migration file rather than silently drifting from the repo |
| `--origins` on `serve` | INTEGRATE | D-05. Replaces PocketBase's allow-all default with the Cloudflare Pages origin and preview-subdomain wildcard. A browser CORS control only, not the access boundary — the collection rules are that. |
| PocketBase Admin UI (`_superusers`) | INTEGRATE | Operations only. ACCT-04's manual reset path (D-08) and the one-time provisioning of the shared account (D-07). Never reachable from the app, and restricted at the Traefik layer (threat T-01-02). |
| `pocketbase superuser` CLI | INTEGRATE | Creating the VPS owner's admin credential at first run, and deleting the Task 1 smoke-test row. Distinct from the shared household credential (RESEARCH Pitfall B) |
| SMTP settings | OPT-OUT | D-08 — no mail sender is configured in v1, which is precisely why the recovery endpoints above are opted out. Re-enabling this is a self-contained later change requiring no data migration |
| S3 / external storage settings | OPT-OUT | No file fields exist, and pointing storage at a third-party object store would move GDPR Art. 9 data off the developer's own hardware (D-20) — the one thing D-01 exists to prevent |
| Backups settings (scheduled / remote) | OPT-OUT | Of the built-in scheduler. Backup is a host-local copy of the pb_data volume (docs/pocketbase-runbook.md). The built-in remote-backup target is an S3 endpoint, which the row above rules out. |
| JS hooks (`pb_hooks/*.js`) | OPT-OUT | D-02 — no custom backend logic beyond PocketBase itself. Every rule this phase needs is expressible as a collection API rule; adding server-side hooks would create a second place where behaviour lives |
| Log / analytics settings, crons, `_logs` retention tuning | OPT-OUT | No product need in Phase 1. Notably, nothing in this project may ship request bodies to an external log or error tracker (D-20, prohibition in plans 01-01 and 01-03) |

## SDK client construction and request behaviour

| Capability | Decision | Reason |
|---|---|---|
| `new PocketBase(baseUrl)` | INTEGRATE | Absolute HTTPS endpoint from `VITE_PB_URL` (PROJECT.md Constraints, D-06). Constructed once, in `src/api/client.ts`, and exported |
| Structured 400 error responses (`data.<field>`) | INTEGRATE | Two uses: the duplicate-`id` retry check that makes a create idempotent (D-12), and per-field form validation surfaced without hand-rolled error parsing |
| Request auto-cancellation (`isAbort` on the raised error) | INTEGRATE | Handled as a swallow (RESEARCH Pitfall A): the SDK aborts a pending request when an identical one fires; the wrapper swallows that error so concurrent list calls show no "couldn't load" toast. |
| Explicit `requestKey` / disabling auto-cancel per call | OPT-OUT | The swallow above covers every concurrent case in this phase. Reach for a request key only if a call site genuinely needs two identical requests in flight at once, which none does |
| `pb.authStore.save()` with an externally-obtained token | OPT-OUT | The SDK owns the token's storage and format. Reading or injecting it manually is forbidden by RESEARCH's "Don't Hand-Roll" table and would bypass the cross-tab sync LocalAuthStore provides for free. |
| `pb.beforeSend` / `afterSend` interceptors | OPT-OUT | The only plausible use here is logging requests — which carry the shared password on the auth call and children's names on every other call. Prohibited outright (D-20, prohibition P1 in plan 01-01). |
| `pb.health.check()` | INTEGRATE | Operations only. The deploy verification in plans 01-01 and 01-02 hits the health path to prove the Traefik route and TLS resolve. Not called from application code. |
