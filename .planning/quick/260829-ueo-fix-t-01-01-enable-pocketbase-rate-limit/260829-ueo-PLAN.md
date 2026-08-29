---
phase: 01-shared-household-account
plan: 01
type: execute
mode: quick
wave: 1
depends_on: []
autonomous: true
review_findings: [T-01-01, T-01-06, T-01-18]
files_modified:
  - pb_migrations/1756400800_enable_rate_limits.js
  - scripts/verify-auth-lock.sh
  - deploy/README.md
  - src/guards/childrenApiSurface.test.ts
estimate:
  tokens: 30000
  tasks: 3
  confidence: medium
---

<objective>
Close the one blocking open threat from the Phase 01 security audit (T-01-01),
the one non-blocking open threat (T-01-06), and audit warning 1 (T-01-18).

T-01-01: PocketBase v0.40.1 ships the `*:auth` rate-limit rule but with the
master `rateLimits.enabled` toggle OFF. The plan's mitigation assumed it "stays
enabled" — it does not. Confirmed empirically: 50 failed logins returned 0x HTTP
429. Because this setting lives in `pb_data` (which does NOT carry to the VPS),
the fix must be a migration so it is schema-as-code and survives the rebuild.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/phases/01-shared-household-account/01-01-PLAN.md
@pb_migrations/1756400600_lock_users_collection.js
@pb_migrations/1756400000_users_token_duration.js
@scripts/verify-auth-lock.sh
@deploy/README.md
@src/api/children.ts
</context>

<environment>
- Local PocketBase v0.40.1 binary at repo root (`./pocketbase`, gitignored), likely
  RUNNING at 127.0.0.1:8090. `serve` auto-applies pending `pb_migrations/`.
- Migrations are append-only once run — add NEW timestamped files only, never edit
  `1756400100/200/300/600/700`.
- Settings API in PocketBase JSVM v0.40.x: `const s = $app.settings()` (or the
  `(app) => { const s = app.settings() }` form used by the other migrations in
  this repo — match the existing `migrate((app) => {...}, (app) => {...})` shape).
  The rate-limit config is `s.rateLimits.enabled` (boolean) with `s.rateLimits.rules`
  already populated by PocketBase's shipped defaults. Verify the exact property
  path empirically against the running instance if unsure — read
  `GET /api/settings` as a superuser (a throwaway superuser via
  `./pocketbase superuser upsert`, deleted after; never commit the password,
  write it to a scratch file OUTSIDE the repo).
- `.env*` writes are refused by this session's permission config. Export
  `VITE_PB_URL=http://127.0.0.1:8090` per command.
- Green bar = `npm run lint`, `npm test`, `npm run test:tz`,
  `VITE_PB_URL=http://127.0.0.1:8090 npm run build`, plus
  `PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh` (checks A + C).
- Leave PocketBase running at 127.0.0.1:8090 when done (the security auditor re-runs against it).
</environment>

<tasks>

<task type="tracer" tdd="false">
  <name>Task 1: Enable PocketBase login rate limiting via migration (T-01-01)</name>
  <files>pb_migrations/1756400800_enable_rate_limits.js, scripts/verify-auth-lock.sh</files>
  <read_first>
    `pb_migrations/1756400600_lock_users_collection.js` for the exact
    `migrate((app) => {...}, (app) => {...})` shape, the `/// <reference>` line,
    and the header-comment style. `scripts/verify-auth-lock.sh` for its `pass`/
    `fail` helpers and the check-A structure the new check C mirrors.
  </read_first>
  <action>
    Write `pb_migrations/1756400800_enable_rate_limits.js`. Timestamp prefix
    `1756400800` — after `...400700` so it applies last. Header comment names
    T-01-01 and states plainly: PocketBase v0.40.1 ships `rateLimits.rules` with
    the `*:auth` rule but `rateLimits.enabled = false`; this migration flips it on
    so the control is schema-as-code and survives the VPS `pb_data` rebuild
    (deploy/README.md notes pb_data does not carry over).

    Up branch: `const s = app.settings(); s.rateLimits.enabled = true; app.save(s);`
    — do NOT redefine `s.rateLimits.rules`; PocketBase's shipped defaults (incl.
    `*:auth` at 2 requests / 3s) are kept as-is. If the property path differs on
    v0.40.1, probe `GET /api/settings` as a throwaway superuser and match the real
    shape; record what you found in the SUMMARY.
    Down branch: set `s.rateLimits.enabled = false` and `app.save(s)` — restore
    the shipped default.

    Then add **Check C** to `scripts/verify-auth-lock.sh` (always-run, like check A):
    fire ~15 rapid unauthenticated `POST /api/collections/users/auth-with-password`
    with a bogus body, capture HTTP statuses, and `pass` only if at least one
    response is `429`; `fail` with a clear message if none are (rate limiting off).
    Keep every credential/URL from the environment; no literals. Update the
    file's header comment block to describe check C alongside A and B.

    Live re-verification (run it, don't just assert): ensure PocketBase is running
    so `1756400800` applies (restart it if needed), then
    `PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh` — checks A and
    C must both PASS. Record the observed 429 in the SUMMARY.
  </action>
  <verify>
    <automated>ls pb_migrations/1756400800_enable_rate_limits.js</automated>
    <automated>test -x scripts/verify-auth-lock.sh</automated>
    <automated>PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh</automated>
    <automated>git diff --name-only ae615b7..HEAD -- pb_migrations/1756400100_create_children.js pb_migrations/1756400600_lock_users_collection.js | (! grep .)</automated>
  </verify>
  <done>
    A migration enables `rateLimits.enabled` on the server; a rapid burst of
    failed logins against the running instance now returns at least one HTTP 429;
    `scripts/verify-auth-lock.sh` check C proves it and is re-runnable against the
    VPS later. No previously-shipped migration edited.
  </done>
  <reversibility rating="reversible">Down branch restores the shipped default; no data touched.</reversibility>
</task>

<task type="auto" tdd="false">
  <name>Task 2: Document the T-01-06 resource-contention watch item</name>
  <files>deploy/README.md</files>
  <read_first>`deploy/README.md` in full — match its heading style and tone.</read_first>
  <action>
    Add a short section to `deploy/README.md` (near "Backup procedure" / the
    operational content, not inside the deferred checklist). Heading names
    T-01-06. One paragraph: PocketBase runs on the smallest Hetzner tier
    alongside Foundry VTT; it is a single Go binary with an embedded SQLite DB and
    a minimal idle footprint (the reason it was chosen over Appwrite's
    multi-container stack, D-01), so resource contention is accepted as an
    operational watch item rather than mitigated in code — watch VPS memory/CPU
    after the real deploy and after Phase 2 adds sick-day volume. This is the
    documentation the `accept` disposition for T-01-06 requires.
  </action>
  <verify>
    <automated>grep -q 'T-01-06' deploy/README.md</automated>
  </verify>
  <done>`deploy/README.md` carries a T-01-06 watch-item entry; the `accept` disposition is now satisfied.</done>
  <reversibility rating="reversible">Doc-only.</reversibility>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Standing guard that the children API has no delete call (T-01-18, audit warning 1)</name>
  <files>src/guards/childrenApiSurface.test.ts</files>
  <read_first>
    `src/guards/migrationRules.test.ts` and `src/guards/noThirdPartyAssets.test.ts`
    for the source-scan guard pattern (read a source file, strip comments, assert
    on the remaining text). `src/api/children.ts` for the current surface.
  </read_first>
  <action>
    New guard `src/guards/childrenApiSurface.test.ts`. Read `src/api/children.ts`,
    strip comments the same way the sibling guards do, and assert the remaining
    code contains no `.delete(` call and no `collection('children').delete`
    pattern — a `deleteChild()` added later must fail `npm test`, not rely solely
    on the server's `deleteRule = null`. Header comment: this is a regression
    guard closing security-audit warning 1 for T-01-18 (removal is a soft archive,
    D-16); it complements, not replaces, the server-side `deleteRule = null`.
    RED (guard present, no assertion target yet is not applicable — write it green
    since children.ts already has no delete call; confirm it would fail by
    temporarily adding a `.delete(` string in a scratch check, then remove).
  </action>
  <verify>
    <automated>npm test -- src/guards/childrenApiSurface.test.ts</automated>
    <automated>npm run lint</automated>
  </verify>
  <done>
    `src/guards/childrenApiSurface.test.ts` fails the suite if a delete call is
    added to the children API layer. Audit warning 1 closed.
  </done>
  <reversibility rating="reversible">Test-only.</reversibility>
</task>

</tasks>

<verification>
1. `npm run lint`
2. `npm test`
3. `npm run test:tz`
4. `VITE_PB_URL=http://127.0.0.1:8090 npm run build`
5. `PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh` (A + C PASS)
6. `git diff` confirms `1756400100/200/300/600/700` unmodified.
</verification>

<success_criteria>
- A rapid burst of failed logins against the running local PocketBase returns >=1 HTTP 429 (T-01-01 closed and proved).
- `scripts/verify-auth-lock.sh` check C is committed and re-runnable.
- `deploy/README.md` has a T-01-06 watch-item entry.
- `src/guards/childrenApiSurface.test.ts` guards against a children-API delete call.
- All four quality gates green; no previously-shipped migration edited.
- Audit warnings 2, 3, 4 are NOT in scope — left for a later pass.
</success_criteria>

<output>
Write `.planning/quick/260829-ueo-fix-t-01-01-enable-pocketbase-rate-limit/260829-ueo-SUMMARY.md`
with `status: complete`. Record: the exact settings property path that worked on
v0.40.1, the observed HTTP status from the login burst before and after, and
whether `scripts/verify-auth-lock.sh` check C needed any tuning (burst size /
timing) to reliably trip the 429.
</output>
