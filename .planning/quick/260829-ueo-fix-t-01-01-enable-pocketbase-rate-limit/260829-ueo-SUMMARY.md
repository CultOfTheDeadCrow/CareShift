---
phase: 01-shared-household-account
plan: 260829-ueo
subsystem: infra
tags: [pocketbase, rate-limiting, security, migrations, gdpr, vitest]

requires:
  - phase: 01-shared-household-account
    provides: "PocketBase users auth collection, lock/pin migrations (1756400600/700), scripts/verify-auth-lock.sh, src/api/children.ts"
provides:
  - "pb_migrations/1756400800_enable_rate_limits.js — flips settings.rateLimits.enabled to true (T-01-01)"
  - "scripts/verify-auth-lock.sh Check C — always-run failed-login burst that asserts >=1 HTTP 429"
  - "deploy/README.md T-01-06 resource-contention watch-item entry (accept disposition satisfied)"
  - "src/guards/childrenApiSurface.test.ts — regression guard against a children-API delete call (T-01-18)"
affects: [security-audit, phase-02, deploy]

actuals:
  tokens: 4500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "PocketBase settings-as-code: runtime settings that live in pb_data are pinned via an append-only migration so they survive the VPS rebuild"
    - "Always-run acceptance check in verify-auth-lock.sh: probe the running server for a security control rather than trusting migration source"

key-files:
  created:
    - pb_migrations/1756400800_enable_rate_limits.js
    - src/guards/childrenApiSurface.test.ts
  modified:
    - scripts/verify-auth-lock.sh
    - deploy/README.md

key-decisions:
  - "The working settings property path on PocketBase v0.40.1 is settings.rateLimits.enabled (boolean), read via app.settings() / saved via app.save(settings) — NOT app.settings().rateLimits nested differently. Verified against GET /api/settings."
  - "The up branch touches ONLY rateLimits.enabled; rateLimits.rules is left as PocketBase ships it (*:auth = 2 req / 3s)."
  - "Check C fires 15 back-to-back requests with no inter-request delay — reliably trips the 2/3s *:auth limiter with no timing tuning needed."

patterns-established:
  - "Settings-as-code migration: pin a pb_data runtime setting via append-only migration + prove it live in verify-auth-lock.sh"

requirements-completed: []

coverage:
  - id: D1
    description: "PocketBase login rate limiting is enabled — a rapid burst of failed logins against the running instance returns >=1 HTTP 429"
    verification:
      - kind: integration
        ref: "PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh (Check C)"
        status: pass
      - kind: other
        ref: "manual burst: 15x POST /api/collections/users/auth-with-password -> 400 400 then 429 x13"
        status: pass
    human_judgment: false
  - id: D2
    description: "scripts/verify-auth-lock.sh Check C is committed and re-runnable against the VPS later"
    verification:
      - kind: integration
        ref: "scripts/verify-auth-lock.sh#Check C; test -x scripts/verify-auth-lock.sh"
        status: pass
    human_judgment: false
  - id: D3
    description: "deploy/README.md carries a T-01-06 resource-contention watch-item entry"
    verification:
      - kind: other
        ref: "grep -q 'T-01-06' deploy/README.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "src/guards/childrenApiSurface.test.ts fails the suite if a delete call is added to the children API layer"
    verification:
      - kind: unit
        ref: "src/guards/childrenApiSurface.test.ts (3 tests incl. detection canary)"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-08-29
status: complete
---

# Phase 01 Quick Task 260829-ueo: Enable PocketBase Login Rate Limiting Summary

**PocketBase `settings.rateLimits.enabled` flipped on via append-only migration so the shipped `*:auth` 2-req/3s rule actually throttles brute-force against the single shared household password; verify-auth-lock.sh Check C proves it live; T-01-06 documented and a children-API delete-call guard added.**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-08-29
- **Tasks:** 3
- **Files modified:** 4 (2 created, 2 modified)

## Accomplishments

- **T-01-01 closed and proved.** New migration `pb_migrations/1756400800_enable_rate_limits.js` sets `settings.rateLimits.enabled = true`. Before: a 15-request failed-login burst returned `15x HTTP 400, 0x 429`. After (migration applied on restart): `400 400` then `429 x13` — the `*:auth` rule (2 requests / 3s) engages exactly as documented.
- **`scripts/verify-auth-lock.sh` Check C** added as an always-run probe (alongside Check A): fires 15 rapid unauthenticated `auth-with-password` requests and `fail`s unless at least one is `429`. Re-runnable against the VPS in the follow-up infra plan.
- **T-01-06 (non-blocking, accept disposition)** documented in `deploy/README.md` under a new "Resource contention with Foundry VTT (T-01-06)" section near the backup procedure.
- **T-01-18 / audit warning 1** closed with `src/guards/childrenApiSurface.test.ts` — source-scans `src/api/children.ts` (comments stripped, sibling-guard pattern) and fails if a `.delete(` call or `collection('children').delete` pattern appears. Includes a canary test that exercises the detection regexes against a synthetic `deleteChild()`.

## Requested details (from plan `<output>`)

- **Exact settings property path that worked on v0.40.1:** `settings.rateLimits.enabled` (boolean). Accessed via `const settings = app.settings()`, mutated in place, persisted with `app.save(settings)` — the same `migrate((app) => {...}, (app) => {...})` shape as `1756400000_users_token_duration.js`. `GET /api/settings` as a superuser confirmed the shape: `rateLimits: { rules: [...], excludedIPs: [], enabled: false }`. The shipped `rules` array already contains `{ label: "*:auth", duration: 3, maxRequests: 2 }` — left untouched.
- **Observed HTTP status, failed-login burst of 15:**
  - BEFORE migration: `400 400 400 400 400 400 400 400 400 400 400 400 400 400 400` (0x 429)
  - AFTER migration: `400 400 429 429 429 429 429 429 429 429 429 429 429 429 429` (13x 429)
- **Did Check C need burst-size / timing tuning?** No. 15 back-to-back `curl` requests with no `sleep` between them trips the 2-req/3s limiter on the 3rd request every run. No `--max-time` shaping, no inter-request delay, no retry loop needed. Check C uses 15 for a wide margin.

## Task Commits

1. **Task 1: Enable PocketBase login rate limiting via migration (T-01-01)** — `2df9f08` (feat)
2. **Task 2: Document the T-01-06 resource-contention watch item** — `c989575` (docs)
3. **Task 3: Standing guard that the children API has no delete call (T-01-18)** — `e7fd426` (test)

## Files Created/Modified

- `pb_migrations/1756400800_enable_rate_limits.js` (created) — up: `settings.rateLimits.enabled = true`; down: restore shipped default `false`. Object-shape guard so a field rename degrades to a no-op.
- `scripts/verify-auth-lock.sh` (modified) — added Check C (always-run 429 burst probe) + header-comment block describing it alongside A and B.
- `deploy/README.md` (modified) — new "Resource contention with Foundry VTT (T-01-06)" section.
- `src/guards/childrenApiSurface.test.ts` (created) — delete-call regression guard, 3 tests.

## Decisions Made

- Kept `rateLimits.rules` exactly as PocketBase ships it — only the master toggle was off, and the shipped `*:auth` 2/3s / `*:create` 20/5s / `/api/` 300/10s defaults are sensible for a two-user app.
- Check C lives in `verify-auth-lock.sh` (not a new script) because that file is already the "runs against local now, runs against the VPS later" acceptance harness the `.continue-here.md` rule mandates for any PocketBase-auth-touching change.

## Deviations from Plan

None — plan executed exactly as written. The plan's Task 1 fallback path ("probe `GET /api/settings` if the property path differs") was exercised as written and the assumed path (`s.rateLimits.enabled`) proved correct.

## Issues Encountered

- The session-start git snapshot showed `ae615b7` as HEAD, but actual HEAD was `277d365` (the snapshot was stale). The plan's Task 1 verify command `git diff --name-only ae615b7..HEAD -- .../1756400600...` lists `1756400600`/`1756400700` because those migrations were *added* (not modified) in a commit after `ae615b7`. Confirmed directly: `git diff --name-only HEAD -- <all 8 shipped migrations>` is empty — **no previously-shipped migration was edited.** Only the new `1756400800` file was added.
- `./pocketbase superuser list` is not a valid subcommand on v0.40.1; used `superuser upsert` / `superuser delete` only. The throwaway superuser `throwaway-su@careshift.test` was created for the `GET /api/settings` probe and **deleted** afterwards; its password was written to a scratch file outside the repo tree and removed.

## Verification (all green)

| Gate | Result |
|------|--------|
| `npm run lint` | pass |
| `npm test` | 14 files, 94 tests pass |
| `npm run test:tz` | 14 files, 94 tests pass |
| `VITE_PB_URL=http://127.0.0.1:8090 npm run build` | pass (tsc -b + vite build) |
| `PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh` | Check A PASS, Check C PASS (B skipped — no superuser env) |
| shipped migrations `1756400000..700` unmodified vs HEAD | confirmed clean |

## Environment State

- Local PocketBase v0.40.1 left **running** at `127.0.0.1:8090` (PID from `./pocketbase serve --http=127.0.0.1:8090 --origins=http://localhost:5173`), migration `1756400800` applied, `rateLimits.enabled = true`, health `200`. Ready for the security auditor to re-run.
- Throwaway superuser deleted. No scratch secret committed.

## Next Phase Readiness

- T-01-01 blocking threat closed at the code/local level. The follow-up VPS/Cloudflare infra plan must re-run `PB_URL=<vps-url> bash scripts/verify-auth-lock.sh` against production to confirm the migration applied there too (PocketBase auto-applies `pb_migrations/` on serve).
- Audit warnings 2, 3, 4 are NOT in scope — left for a later pass per the plan.

## Self-Check: PASSED

All 5 deliverable files present on disk; all 3 task commits (`2df9f08`, `c989575`, `e7fd426`) present in git history.

---
*Phase: 01-shared-household-account*
*Completed: 2026-08-29*
