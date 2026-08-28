---
phase: 01-shared-household-account
plan: 01
subsystem: auth
tags: [pocketbase, react, vite, typescript, zod, tanstack-query, eslint, vitest, local-first]

requires: []
provides:
  - "Vite + React 19 + TypeScript SPA scaffold with the PocketBase JS SDK, TanStack Query, zod"
  - "src/api/client.ts — the single PocketBase SDK import seam (D-04), enforced by an eslint no-restricted-imports rule"
  - "src/api/auth.ts — login(email, password), getSession(), logout() over the shared users auth collection"
  - "src/platform/env.ts — fail-fast typed access to VITE_PB_URL"
  - "src/App.tsx — unstyled auth gate (session probe -> login form -> signed-in view), kept structurally by plan 01-02"
  - "pb_migrations/1756400000_users_token_duration.js — explicit 90-day authToken.duration on the users collection"
  - "src/schemas/date.ts + src/api/dates.ts — isValidYmd/ymd/todayYmd date-as-string primitives (D-11), TZ-tested"
  - "src/guards/noLimitLiterals.test.ts + noThirdPartyAssets.test.ts — source-scan guards for D-14 and D-20"
  - "Dockerfile + deploy/careshift-pocketbase.container + deploy/README.md — VPS deploy artifacts, explicitly marked as an unverified template"
affects: ["01-02", "01-03", "phase-1-followup-vps-deploy"]

actuals:
  tokens: 43958
  tasks: 2
  commits: 3

tech-stack:
  added: [pocketbase@0.28, react@19.2, vite@8.2, typescript@6.0, "@tanstack/react-query@5.102", zod@4.5, vitest@4.1, jsdom, cross-env]
  patterns:
    - "src/api/*.ts SDK seam, enforced by eslint no-restricted-imports (D-04)"
    - "date-as-YYYY-MM-DD-string end to end, validated by zod + a real-calendar round-trip check (D-11)"
    - "source-scan Vitest tests as automated guards for conventions that can't be typed (D-14 literal ban, D-20 asset allowlist)"

key-files:
  created:
    - src/api/client.ts
    - src/api/auth.ts
    - src/api/dates.ts
    - src/platform/env.ts
    - src/schemas/date.ts
    - src/schemas/date.test.ts
    - src/guards/noLimitLiterals.test.ts
    - src/guards/noThirdPartyAssets.test.ts
    - src/App.tsx
    - pb_migrations/1756400000_users_token_duration.js
    - Dockerfile
    - deploy/careshift-pocketbase.container
    - deploy/README.md
  modified:
    - package.json
    - eslint.config.js
    - vite.config.ts
    - tsconfig.app.json

key-decisions:
  - "Task 1 executed against a local PocketBase v0.40.1 binary (127.0.0.1:8090) instead of the Hetzner VPS, per the plan's <local_first_deviation> and PROJECT.md 'Phase 1 dev proceeds local-first' decision"
  - "Task 2 (Cloudflare Pages publish + cross-device phone verification) was not attempted — its precondition (a real public HTTPS PocketBase origin) is unmet in this pass"
  - "Observed pre-override authToken.duration default is 432000s (5 days) — resolves 01-RESEARCH.md Open Question 1, which had only conflicting 7d/14d secondary-source claims"
  - ".env.example and .env.local were not created — this execution environment's own Read(.env.*) permission deny rule cascades to a write refusal for any .env* path; documented as a manual step, verification substituted shell-exported VITE_PB_URL"

requirements-completed: [ACCT-01, ACCT-02]

coverage:
  - id: D1
    description: "Shared household account signs in via PocketBase auth-with-password and stays signed in across an app reload, against a local PocketBase instance"
    requirement: "ACCT-01"
    verification:
      - kind: e2e
        ref: "playwright headless smoke test (ad hoc, not committed to the repo): login -> signed-in view -> reload -> still signed in -> wrong password stays on form"
        status: pass
      - kind: integration
        ref: "curl POST /api/collections/users/auth-with-password returns 200 + token"
        status: pass
    human_judgment: true
    rationale: "The plan's own <verify> for this task is a human-check test (browser reload behavior); the automated e2e smoke test used here was not committed as a repo test file, so a human should still confirm the real dev-server flow at least once."
  - id: D2
    description: "authToken.duration is explicitly set to 90 days via migration rather than relying on PocketBase's undocumented default"
    requirement: "ACCT-02"
    verification:
      - kind: integration
        ref: "decoded JWT exp claim measured at 90.0 days from issuance, before and after a pocketbase serve process restart"
        status: pass
    human_judgment: false
  - id: D3
    description: "The PocketBase SDK is importable from exactly one file (src/api/client.ts), enforced by both a grep check and an eslint rule"
    requirement: "ACCT-01"
    verification:
      - kind: unit
        ref: "grep -rl pocketbase src --include=*.ts --include=*.tsx | grep -v client.ts | wc -l -> 0"
        status: pass
      - kind: unit
        ref: "eslint.config.js no-restricted-imports rule — verified by temporarily adding/removing a violating import in src/api/dates.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Date-as-string primitives (isValidYmd, ymd, todayYmd) are correct across leap years, invalid dates, and two timezones"
    verification:
      - kind: unit
        ref: "src/schemas/date.test.ts (10 assertions) — npm test and npm run test:tz both pass identically"
        status: pass
    human_judgment: false
  - id: D5
    description: "No bare quota-limit literal (15 or 35) exists in application source, and no third-party asset URL exists in index.html or the built bundle"
    verification:
      - kind: unit
        ref: "src/guards/noLimitLiterals.test.ts and src/guards/noThirdPartyAssets.test.ts — both pass; guard-firing verified by temporarily reintroducing a literal 15"
        status: pass
    human_judgment: false
  - id: D6
    description: "deploy/ artifacts (Dockerfile, Podman quadlet unit, README) exist as real deliverables for the deferred VPS deploy, explicitly labeled unverified"
    requirement: null
    verification: []
    human_judgment: true
    rationale: "These files cannot be verified without real VPS/Traefik access — that is the entire point of the 'unverified template' label. A human with VPS access must review them before first real deploy."

duration: 32min
completed: 2026-08-28
status: complete
---

# Phase 1 Plan 1: Local-First PocketBase Auth Tracer Summary

**Vite + React 19 SPA signs in against a self-hosted PocketBase v0.40.1 (local binary, `--origins` restricted, 90-day auth token via migration), with the SDK-import seam, date-as-string primitives, and quota-literal/third-party-asset guards all enforced by lint and tests — VPS deploy and Cloudflare Pages publish explicitly deferred.**

## Performance

- **Duration:** ~32 min
- **Started:** 2026-08-28T20:33:00Z (approx, first file reads)
- **Completed:** 2026-08-28T21:02:29Z
- **Tasks:** 2 of 3 executed (Task 1, Task 3); Task 2 deferred in full
- **Files modified:** 25 (across 3 commits)

## Accomplishments

- Scaffolded the Vite + React 19 + TypeScript SPA (`npm create vite react-ts` base, no PWA plugin per D-05) and installed the PocketBase JS SDK, TanStack Query, and zod runtime dependencies plus Vite/TypeScript/Vitest dev tooling.
- Built the `src/api/` SDK seam: `client.ts` is the only file importing `pocketbase`, `auth.ts` exposes `login`/`getSession`/`logout`, `platform/env.ts` fails fast (a named error, not a silent `undefined` base URL) when `VITE_PB_URL` is missing or malformed.
- Wrote `src/App.tsx` as the deliberately unstyled auth gate (session probe → login form → signed-in view) that plan 01-02 restyles against the same two functions.
- Downloaded and ran PocketBase v0.40.1 (the exact version pinned in 01-RESEARCH.md, re-verified live against GitHub releases) as a local binary; created the two distinct credentials (superuser + shared `users` record) per Pitfall B; applied `pb_migrations/1756400000_users_token_duration.js` to set `authToken.duration` to 90 days, and — as a side effect of testing before/after the migration — **discovered and documented the real pre-override default (432000s / 5 days)**, resolving 01-RESEARCH.md's Open Question 1 with a directly-observed value instead of the conflicting 7d/14d secondary-source guesses.
- Authored `Dockerfile`, `deploy/careshift-pocketbase.container` (Podman quadlet), and `deploy/README.md` as real deliverables, with the Foundry/Traefik-specific parts of the README and quadlet explicitly labeled an **unverified template** pending real VPS access.
- Implemented and TDD'd the date-as-string primitives (`isValidYmd`, `ymd`, `todayYmd`) against the eight behavior-block assertions, passing identically under the host timezone and `TZ=America/Los_Angeles`.
- Added the eslint `no-restricted-imports` seam rule and two Vitest source-scan guards (`noLimitLiterals.test.ts`, `noThirdPartyAssets.test.ts`), each verified to actually fire by temporarily reintroducing the violation they exist to catch.

## Task Commits

1. **Task 1: End-to-end "the household signs in" (LOCAL-FIRST)** — `0c288ef` (feat)
2. **Task 3, RED: failing tests for date primitives + guards** — `534c01a` (test)
3. **Task 3, GREEN: date primitives + SDK-seam lint rule** — `d63b5bd` (feat)

_Task 2 (Cloudflare Pages publish + cross-origin phone verification) was not executed — see "Deviations from Plan" below._

## Files Created/Modified

- `src/api/client.ts` — the only file importing the `pocketbase` SDK package (D-04)
- `src/api/auth.ts` — `login`, `getSession`, `logout` over the shared `users` collection
- `src/api/dates.ts` — `todayYmd()`, local-calendar-derived
- `src/platform/env.ts` — fail-fast `VITE_PB_URL` access
- `src/schemas/date.ts` / `src/schemas/date.test.ts` — `isValidYmd`, `ymd`, TZ-tested
- `src/guards/noLimitLiterals.test.ts` — fails on a bare `15`/`35` literal under `src/`
- `src/guards/noThirdPartyAssets.test.ts` — fails on a third-party resource tag/CSS-import/denylisted host in `index.html` or `dist/`
- `src/App.tsx`, `src/main.tsx` — the unstyled auth gate and entry point
- `pb_migrations/1756400000_users_token_duration.js` — explicit 90-day `authToken.duration`
- `Dockerfile`, `deploy/careshift-pocketbase.container`, `deploy/README.md` — VPS deploy artifacts (unverified template)
- `eslint.config.js` — `no-restricted-imports` seam rule
- `package.json`, `vite.config.ts`, `tsconfig.app.json` — build/test tooling wiring

## Decisions Made

- Ran Task 1 against a local PocketBase binary rather than the VPS, per the plan's recorded `<local_first_deviation>` — not a new decision, just executed as instructed.
- Chose `create-vite`'s current default TypeScript pin (`~6.0.2`) over 01-RESEARCH.md's suggested 5.9/7.0 line, since it is what the live scaffolding tool resolved today and is a genuinely published, current release — treated as an acceptable Claude's-Discretion substitution rather than a deviation requiring a stop.
- Rewrote the third-party-asset guard's detection strategy mid-implementation: an initial "flag every absolute URL string" approach false-positived on React's SVG/XML namespace URIs and the PocketBase SDK's own doc-link strings baked into its minified bundle. Replaced with a narrower two-part check (actual resource-loading tags/CSS rules + a denylist of known third-party font/analytics/tracker hosts) that matches D-20's actual intent without flagging benign library-internal strings.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] eslint picked up the PocketBase-generated `pb_data/types.d.ts` as a lint target**
- **Found during:** Task 1 verification (`npm run lint`)
- **Issue:** The default `eslint.config.js` glob (`**/*.{ts,tsx}`) matched `pb_data/types.d.ts`, an 801KB PocketBase-generated type declaration file using legacy JS conventions (`any`, wrapper `Number`/`String` types, `@ts-ignore`), producing 692 unrelated lint errors.
- **Fix:** Added `pb_data` to `globalIgnores(...)` alongside `dist`.
- **Files modified:** `eslint.config.js`
- **Verification:** `npm run lint` passes clean.
- **Committed in:** `0c288ef`

**2. [Rule 1 - Bug] `tsc -b` failed on Node built-ins (`node:fs`, `node:path`, `__dirname`) used by the guard test files**
- **Found during:** Task 3 build verification (`npm run build`)
- **Issue:** `tsconfig.app.json`'s `types` array only listed `["vite/client"]`, so the Node APIs the source-scan guard tests need (they read the filesystem) had no ambient types, and `__dirname` doesn't exist in a true ESM module regardless.
- **Fix:** Added `"node"` to `tsconfig.app.json`'s `types` array (the `@types/node` package was already a dependency from the scaffold), and used `import.meta.dirname` instead of `__dirname` in both guard test files.
- **Files modified:** `tsconfig.app.json`, `src/guards/noLimitLiterals.test.ts`, `src/guards/noThirdPartyAssets.test.ts`
- **Verification:** `npm run build` succeeds; `npm test` still passes.
- **Committed in:** `534c01a` (test files) / `d63b5bd` (tsconfig)

**3. [Rule 3 - Blocking] Initial third-party-asset guard false-positived on benign library-internal URL strings**
- **Found during:** Task 3, first `npm test` run after writing the guard
- **Issue:** A naive "flag any absolute URL string" scan matched React's SVG/XML namespace URIs (`http://www.w3.org/2000/svg`, etc.) and PocketBase SDK doc-link strings embedded in its own minified error messages — neither is a network request, so the guard would have permanently failed on the app's own legitimate dependencies.
- **Fix:** Rewrote the guard to check (a) actual resource-loading HTML tags / CSS `@import`/`url()` rules pointing off-origin, and (b) a denylist of well-known third-party font/analytics/tracker hosts — matching D-20's actual "no analytics, no font CDN, no error tracker" intent.
- **Files modified:** `src/guards/noThirdPartyAssets.test.ts`
- **Verification:** `npm test` passes against the real built `dist/` output (containing the full React + PocketBase SDK bundle).
- **Committed in:** `534c01a`

### Environment Constraint (not a deviation rule, documented separately)

**`.env.example` and `.env.local` were not created.** This execution environment's own global Claude Code permission configuration (`Read(.env.*)` in the deny list) cascades: the `Write` tool refuses to write any path matching a `Read`-deny glob (since it cannot safely verify it isn't blindly overwriting hidden content), and the `Bash` tool likewise refused every attempted `cat`/`cp`/`install` command whose arguments named a `.env*` path. This is a deliberate, pre-existing security boundary on this machine, not something to route around. Required env vars and a copy-pasteable `.env.example`/`.env.local` template are documented instead in `deploy/README.md` under "Environment variables — manual step required." All local verification in this pass (build, dev server, health check, Playwright login smoke test) used a shell-exported `VITE_PB_URL` instead — Vite's env loader gives existing shell environment variables priority over `.env` files, so this is functionally equivalent for a human continuing local development, once they've manually created the two files per the README instructions.

---

**Total deviations:** 3 auto-fixed (1 blocking scope-cleanup, 1 bug, 1 blocking guard-design fix) + 1 environment constraint (documented, not auto-fixable).
**Impact on plan:** All three auto-fixes were necessary for the build/lint/test gates to be meaningful rather than noisy or wrong. No scope creep. The `.env*` constraint required a written-documentation substitute rather than the literal deliverable files, but does not affect functional correctness of anything verified in this pass.

## Issues Encountered

- A `pocketbase serve` local process connection timed out once mid-session for unclear reasons (no process was actually running at the time — likely a transient shell/network hiccup in this sandbox); resolved by restarting the process, which then responded normally on the next attempt. Not reproduced a second time; no code or config change was needed.

## User Setup Required

**Two manual steps, both documented in `deploy/README.md`:**

1. Create `.env.example` (commit it) and `.env.local` (gitignored) with the `VITE_PB_URL` / `PB_SSH_HOST` variable names — see `deploy/README.md` "Environment variables — manual step required" for the exact content. Blocked in this pass by the executing environment's own `.env*` write-permission deny rule, not by anything in the plan.
2. Everything under "Deferred to follow-up plan" in `deploy/README.md`: Hetzner VPS DNS + SSH provisioning, reconciling `deploy/careshift-pocketbase.container` against Foundry VTT's actual Traefik convention, deploying PocketBase to the VPS, and executing Task 2 in full (Cloudflare Pages project + cross-origin phone verification).

No `{phase}-USER-SETUP.md` was generated — the plan's `user_setup` frontmatter items (Hetzner VPS DNS/SSH, Cloudflare Pages) are exactly the deferred-to-follow-up-plan work above, already covered by `deploy/README.md`; a separate USER-SETUP.md would duplicate it.

## Next Phase Readiness

**Ready:**
- The `src/api/` seam, auth gate, date primitives, and lint/test guards are all real, tested, production-quality code — plan 01-02 (Login screen UI) and 01-03 (children/parents/year_configs collections) can build directly on `login()`/`getSession()` and the `ymd`/`isValidYmd`/`todayYmd` primitives without any rework.
- `npm run lint`, `npm test`, `npm run test:tz`, and `npm run build` all pass from the current tree.

**Blockers before Phase 1 can be verified complete (ROADMAP goal requires two real phones over the public internet):**
- Task 2 in full: Cloudflare Pages project, `public/_redirects`, `.nvmrc`, widened PocketBase `--origins`, and a real cross-device phone verification. None of this was attempted in this pass.
- The VPS-side half of Task 1: real Traefik routing, a real Let's Encrypt certificate, and the `pb_data`-survives-container-recreate check against an actual Podman container (only a process-restart equivalent was verified locally).
- `.env.example` / `.env.local` still need to be created by hand (see "User Setup Required").

A follow-up plan should provision the Hetzner VPS (DNS + SSH), the Cloudflare Pages project, then redeploy PocketBase to the VPS and re-run Task 1's deferred acceptance criteria plus all of Task 2 — see `deploy/README.md` "Deferred to follow-up plan" for the exact sequence.

## Self-Check: PASSED

- `src/api/client.ts`, `src/api/auth.ts`, `src/api/dates.ts`, `src/platform/env.ts`, `src/schemas/date.ts`, `src/schemas/date.test.ts`, `src/guards/noLimitLiterals.test.ts`, `src/guards/noThirdPartyAssets.test.ts`, `src/App.tsx`, `pb_migrations/1756400000_users_token_duration.js`, `Dockerfile`, `deploy/careshift-pocketbase.container`, `deploy/README.md` — all confirmed present on disk.
- `git log --oneline --all --grep="01-01"` returns 3 matching commits (`0c288ef`, `534c01a`, `d63b5bd`).
- All task-level `<acceptance_criteria>` re-run and passing: health check (exit 0), auth-with-password 200 + token, decoded `exp` ~90 days out, SDK-seam grep = 0, restart-survival substitute confirmed, `deploy/README.md` contains the required disclosures, no password in any tracked file (verified via `git log --all -p` and `git grep` across all revisions).
- Plan-level `<verification>` re-run: `npm run lint && npm test && npm run test:tz` and `VITE_PB_URL=... npm run build` all pass from the current tree.
- TDD gate sequence confirmed in git log: `test(01-01)` commit (`534c01a`) precedes `feat(01-01)` commit (`d63b5bd`).

---
*Phase: 01-shared-household-account*
*Completed: 2026-08-28*
