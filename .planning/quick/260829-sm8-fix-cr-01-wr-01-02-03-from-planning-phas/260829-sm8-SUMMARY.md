---
phase: 01-shared-household-account
plan: sm8 (quick)
subsystem: auth
tags: [pocketbase, migrations, tanstack-query, rls, session, react]

requires:
  - phase: 01-shared-household-account
    provides: users auth collection, children/parents/year_configs collections, useSession/useChildren hooks, D-04 api seam
provides:
  - "CR-01 closed: self-registration on the users collection refused by the live server (HTTP 403)"
  - "pb_migrations/1756400600_lock_users_collection.js — users createRule/listRule/updateRule/deleteRule/manageRule = null, OAuth2 disabled"
  - "pb_migrations/1756400700_pin_auth_collection.js — children/parents/year_configs rules pinned to the users auth collection"
  - "scripts/verify-auth-lock.sh — re-runnable anon-registration + household-regression probe"
  - "src/lib/childrenViewState.ts — pure childrenView() so a failed refetch never blanks a loaded list"
  - "global 401 handler in src/lib/queryClient.ts — any 401 clears the session and redirects to /login"
  - "mutation-state resets on the Children screen so stale save errors don't leak across forms"
affects: [phase-01 gate re-run, follow-up VPS/Cloudflare infra plan, phase-02 entries api]

actuals:
  tokens: 13000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "PocketBase auth-boundary changes go in NEW timestamped migrations with working down branches; never edit an applied migration"
    - "Source-scan guards under src/guards/ hold React wiring in place where there is no component-test harness; behavioural rules live in pure src/lib/ modules"
    - "QueryCache onError as the single global 401 seam; retry predicate refuses to retry an unauthorized error"

key-files:
  created:
    - pb_migrations/1756400600_lock_users_collection.js
    - pb_migrations/1756400700_pin_auth_collection.js
    - scripts/verify-auth-lock.sh
    - src/lib/childrenViewState.ts
    - src/lib/childrenViewState.test.ts
    - src/guards/childrenScreenState.test.ts
    - src/lib/queryClient.test.ts
  modified:
    - src/guards/migrationRules.test.ts
    - src/routes/Children.tsx
    - src/api/auth.ts
    - src/hooks/useSession.ts
    - src/lib/queryClient.ts

key-decisions:
  - "The pin expression @request.auth.id != \"\" && @request.auth.collectionName = \"users\" validated on save on PocketBase v0.40.1 — migration two kept, not dropped"
  - "Threw away the CI superuser via the REST API (DELETE /api/collections/_superusers/records/{id}) rather than ./pocketbase superuser delete, to avoid SQLite lock contention with the running server; the subcommand does exist on this binary"
  - "useSession loses its staleness pin so it re-probes on mount/focus under the global 30s default; getSession is a sync store read so the gate never flashes the splash"

patterns-established:
  - "WR-06 anti-reopen guard: a migration that sets createRule=null on users is 'the lock'; any other users-touching migration that assigns createRule at all fails the suite"

requirements-completed: [ACCT-01, ACCT-02, ACCT-03, CHILD-01, CHILD-02]

coverage:
  - id: D1
    description: "Anonymous POST /api/collections/users/records is refused by the live local PocketBase (CR-01)"
    requirement: "ACCT-01"
    verification:
      - kind: integration
        ref: "PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh (check A)"
        status: pass
      - kind: e2e
        ref: "curl -X POST /api/collections/users/records -> HTTP 403"
        status: pass
    human_judgment: false
  - id: D2
    description: "migrationRules.test.ts fails if no migration closes users self-registration or if a later migration re-opens it (WR-06)"
    verification:
      - kind: unit
        ref: "src/guards/migrationRules.test.ts#the users auth collection is locked against self-registration (WR-06)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Rule pin causes no household regression — an authenticated users record still reads the children list"
    requirement: "CHILD-01"
    verification:
      - kind: integration
        ref: "scripts/verify-auth-lock.sh check B (ran in Task 1 with superuser vars) -> children list HTTP 200"
        status: pass
    human_judgment: false
  - id: D4
    description: "A failed background refetch with data cached leaves the children list, Add button and archived section on screen with a retry banner (WR-01)"
    verification:
      - kind: unit
        ref: "src/lib/childrenViewState.test.ts"
        status: pass
      - kind: unit
        ref: "src/guards/childrenScreenState.test.ts#derives its render branches from childrenView()"
        status: pass
    human_judgment: true
    rationale: "No React component-test harness in this repo; the rendered branch behaviour (list stays vs. vanishes) needs a manual check with npm run dev and PocketBase stopped mid-session"
  - id: D5
    description: "Opening/closing a form or switching children starts with a clean save-error state (WR-03)"
    verification:
      - kind: unit
        ref: "src/guards/childrenScreenState.test.ts#resets the add/edit/archive/restore mutation error state (WR-03)"
        status: pass
    human_judgment: true
    rationale: "Guard proves the reset() calls are wired; the absence of a leftover 'Couldn't save' message across a form re-open is a rendered-state check with no component harness"
  - id: D6
    description: "A 401 from any query clears the persisted token and nulls the session so RequireSession redirects to /login (WR-02)"
    verification:
      - kind: unit
        ref: "src/lib/queryClient.test.ts#handleQueryError / shouldRetryQuery"
        status: pass
    human_judgment: true
    rationale: "Unit tests cover the handler and retry predicate; the end-to-end cross-tab redirect (clear pocketbase_auth in another tab, refocus, land on /login) needs a manual browser check"

duration: 14min
completed: 2026-08-29
status: complete
---

# Phase 01 Plan sm8: CR-01 auth-lock gate + WR-01/02/03/06 data-layer fixes

**Closed the CR-01 blocker — PocketBase `users` self-registration is now refused by the live server (HTTP 403) via two new migrations — and fixed the three error/stale-state warnings plus the guard gap that hid CR-01.**

## Performance

- **Duration:** ~14 min
- **Started:** 2026-08-29T20:50Z (approx)
- **Completed:** 2026-08-29T20:57Z (approx)
- **Tasks:** 3 (Task 1 split RED/GREEN)
- **Files modified:** 12 (7 created, 5 modified)

## Accomplishments

- **CR-01 closed at the server, not just in source.** `1756400600_lock_users_collection.js` sets `createRule`, `listRule`, `updateRule`, `deleteRule` and `manageRule` to `null` on the built-in `users` collection, pins `viewRule` to `id = @request.auth.id`, and disables OAuth2 (guarded so a v0.40.x API-shape change is a no-op, not a crash). Verified live: anonymous `POST /api/collections/users/records` now returns **403** (was open — `createRule` shipped as `""`).
- **Defence in depth (migration two kept).** `1756400700_pin_auth_collection.js` replaces `@request.auth.id != ""` with `@request.auth.id != "" && @request.auth.collectionName = "users"` on list/view/create/update for `children`, `parents` and `year_configs`. This expression **validated on save on PocketBase v0.40.1** — the fallback to collection-id pinning and the "drop the file" path were not needed.
- **No household regression.** `scripts/verify-auth-lock.sh` check B (superuser creates a throwaway `users` record → it signs in → GETs children → 200 → record deleted) passed.
- **WR-06 guard.** New `describe` block in `migrationRules.test.ts` scans every migration that calls `findCollectionByNameOrId('users')`, asserts one sets `createRule`/`listRule`/`manageRule` to `null`, and fails the suite if any *other* users-touching migration assigns `createRule` at all (anti-reopen). The rule-pinning migration mentions `"users"` only inside a rule string, so it is correctly excluded.
- **WR-01.** New pure `childrenView()` returns `loading | error | ready{refetchFailed}`: data present is always `ready`, so only a first load that fails with nothing cached hides the list. `Children.tsx` renders the full-screen `ErrorCard` only for the hard-error view and shows a retriable banner above a still-live list when a refetch fails; Add-child stays available.
- **WR-03.** `openForm` / `openArchiveDialog` / `closeArchiveDialog` / `handleRestore` reset the add/edit/archive/restore mutations so no stale "Couldn't save" message survives a form re-open or a switch to another child.
- **WR-02.** `clearSession()` extracted in `src/api/auth.ts` (D-04 seam preserved); `queryClient.ts` gets a `QueryCache.onError` → `handleQueryError` that clears the session and nulls the session query on any 401, plus `shouldRetryQuery` that never retries a 401. `useSession` drops its staleness pin so it re-probes on mount/focus.

## Task Commits

1. **Task 1 (RED): audit the users collection in the migration guard (WR-06)** — `640b559` (test)
2. **Task 1 (GREEN): close self-registration on the users collection (CR-01)** — `6fc98ae` (fix)
3. **Task 2: keep children list through failed refetch, reset stale save errors (WR-01, WR-03)** — `041f69e` (fix)
4. **Task 3: route an expired or cross-tab-cleared session back to login (WR-02)** — `074635a` (fix)

Plan metadata commit (SUMMARY / STATE / requirements) handled by the orchestrator.

## Files Created/Modified

- `pb_migrations/1756400600_lock_users_collection.js` (new) — locks the users auth collection
- `pb_migrations/1756400700_pin_auth_collection.js` (new) — pins the three data collections to the users collection
- `scripts/verify-auth-lock.sh` (new, +x) — re-runnable auth-lock acceptance probe (check A always, check B with superuser vars)
- `src/lib/childrenViewState.ts` (new) — pure `childrenView()` discriminated union
- `src/lib/childrenViewState.test.ts` (new) — 6 cases incl. empty-array-is-data
- `src/guards/childrenScreenState.test.ts` (new) — source-scan wiring guard
- `src/lib/queryClient.test.ts` (new) — 401 handler + retry predicate
- `src/guards/migrationRules.test.ts` — new WR-06 describe block
- `src/routes/Children.tsx` — view-state driven render branches + mutation resets
- `src/api/auth.ts` — `clearSession()` extracted, `logout()` delegates
- `src/hooks/useSession.ts` — staleness pin removed, comment updated
- `src/lib/queryClient.ts` — `QueryCache` onError + `shouldRetryQuery`

## Recorded facts (per plan output spec)

- **Pin expression accepted by PocketBase v0.40.1:** `@request.auth.id != "" && @request.auth.collectionName = "users"` — accepted on `app.save(collection)` for all three collections; confirmed by reading back `GET /api/collections/{children,parents,year_configs}` with a superuser token. Migration two was **not** dropped.
- **Anonymous registration HTTP status — before:** not observed live this session (PocketBase was down before the migrations applied). PocketBase ships `users.createRule = ""` (public self-service registration), so an anonymous `POST /api/collections/users/records` with a valid body would have returned **200/201** — this is the CR-01 hole as documented in `01-REVIEW.md`.
- **Anonymous registration HTTP status — after:** **403** (observed repeatedly via `curl` and via `scripts/verify-auth-lock.sh` check A against the running local server with both new migrations applied).
- **`./pocketbase superuser delete`:** **exists** on this binary (`pocketbase version 0.40.1` — listed under `pocketbase superuser --help` as `delete   Deletes an existing superuser`). It was not used for cleanup: the throwaway CI superuser was removed via `DELETE /api/collections/_superusers/records/{id}` with a superuser token (HTTP 204, re-auth then 400) to avoid SQLite lock contention with the still-running `serve` process.

## Findings status

**Closed by this plan (5):**

| Finding | How |
|---|---|
| CR-01 | `1756400600` + `1756400700` migrations; verified live (anon POST → 403); `verify-auth-lock.sh` committed |
| WR-01 | `childrenView()` + `Children.tsx` render branches; list survives a failed refetch |
| WR-02 | global 401 handler in `queryClient.ts`; `useSession` re-probes on focus |
| WR-03 | mutation `reset()` on every form open/close and target switch |
| WR-06 | `migrationRules.test.ts` now audits the `users` collection incl. anti-reopen |

**Deliberately left open (still in `01-REVIEW.md`):** WR-04 (abort-to-empty-array), WR-05 (ESLint subpath patterns), IN-01 (`newRecordId` modulo bias), IN-02 (`isDuplicateId` breadth), IN-03 (no catch-all route / `/login` redirect), IN-04 (per-mount archived latch), IN-05 (unused icon exports). `01-REVIEW.md` and its findings frontmatter were not modified.

## Decisions Made

- Kept migration two (rule pin) — the `collectionName` expression validates on v0.40.1.
- Removed the CI superuser via REST API rather than the CLI subcommand (lock contention), documented that the subcommand nonetheless exists.
- `useSession` comment does not name the removed option (a verification gate greps the file for `Infinity`).

## Deviations from Plan

None — plan executed exactly as written. All fallback branches in Task 1 (id-based pin, drop migration two, API-delete vs CLI-delete the superuser) were anticipated by the plan; the API-delete branch was taken and is documented above.

## Issues Encountered

- PocketBase `serve` startup log did not print per-migration "Applied" lines; confirmed both migrations applied by reading collection rules back through the superuser API. No migration errors.

## Verification (final gate)

| Gate | Result |
|---|---|
| `npm run lint` | pass |
| `npm test` | pass (13 files, 91 tests) |
| `npm run test:tz` | pass (91 tests) |
| `VITE_PB_URL=http://127.0.0.1:8090 npm run build` | pass |
| `PB_URL=http://127.0.0.1:8090 bash scripts/verify-auth-lock.sh` | PASS (check A; check B ran green in Task 1) |
| `1756400100/200/300_create_*.js` unmodified | confirmed (`git diff ae615b7` empty) |

Local PocketBase left running at `http://127.0.0.1:8090` for the phase verifier re-run.

## Next Phase Readiness

- Phase 01 gate (CR-01) is closed and proved. Re-run the Phase 01 verifier; it will still report `human_needed` for the deferred infra (VPS/Traefik/Cloudflare Pages) and two-phone items — those belong to the separate follow-up VPS plan.
- The three human-checks (D4/D5/D6 rendered behaviour) remain for conversational UAT.

## Self-Check: PASSED

- `pb_migrations/1756400600_lock_users_collection.js` — FOUND
- `pb_migrations/1756400700_pin_auth_collection.js` — FOUND
- `scripts/verify-auth-lock.sh` — FOUND (executable)
- `src/lib/childrenViewState.ts` / `.test.ts` — FOUND
- `src/guards/childrenScreenState.test.ts` — FOUND
- `src/lib/queryClient.test.ts` — FOUND
- Commits `640b559`, `6fc98ae`, `041f69e`, `074635a` — all present in `git log`

---
*Phase: 01-shared-household-account (quick task 260829-sm8)*
*Completed: 2026-08-29*
