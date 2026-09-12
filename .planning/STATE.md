---
gsd_state_version: 1.0
current_phase: 02
current_phase_name: Sick-Day Logging & Paperwork
status: executing
stopped_at: Phase 3 context gathered
last_updated: "2026-09-08T08:47:12.750Z"
last_activity: 2026-09-02
last_activity_desc: Phase 02 Wave 3 (02-03) merged — all plans executed
state_head: 133760e6ea78ae141e324b2de7dde5a41eca65e8
progress:
  total_phases: 4
  completed_phases: 0
  total_plans: 6
  completed_plans: 6
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-27)

**Core value:** At any moment, each parent can see how many Kinderkrankentage they have left — per child and against their per-parent cap — so they never unknowingly exceed the entitlement and can decide who claims a given sick day.
**Current focus:** Phase 02 — Sick-Day Logging & Paperwork

## Current Position

Phase: 02 (Sick-Day Logging & Paperwork) — EXECUTING
Plan: 3 of 3
Status: Ready to execute
Last activity: 2026-09-02 — Phase 02 execution started

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: —
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 32min | 2 tasks | 25 files |
| Phase 01 P02 | 15min | 3 tasks | 37 files |
| Phase 01 P03 | 55min | 3 tasks | 32 files |
| Phase 02 P01 | 50min | 3 tasks | 28 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- **REOPENED 2026-08-28**: Backend was Appwrite Cloud (Frankfurt) for EU residency, but at Phase 01 Task 1 the user rejected it — Appwrite Inc. is US-incorporated (Delaware); data would be Frankfurt-hosted but the company is subject to the US CLOUD Act, same as Supabase/AWS/GCP. D-01 in PROJECT.md needs re-evaluation against EU-incorporated/self-hosted alternatives before Phase 01 resumes.
- Roadmap: Backend is Appwrite Cloud (Frankfurt) for EU residency — research SUMMARY.md predates this and still names Supabase; PROJECT.md Key Decisions is authoritative. (superseded — see reopened note above)
- Roadmap: Phase 1 carries the irreversible decisions — date-only column types, per-year limits rows, shared-account auth with multiple device sessions and one recovery email.
- Roadmap: Cross-year date ranges are rejected at entry (LOG-05), so year scoping stays a plain `WHERE year = ?`; a New-Year illness is two episodes.
- Roadmap: Quota counts are always derived on read from distinct calendar dates — no stored counters, no annual reset job.
- [Phase 01]: Task 1 ran against local PocketBase (127.0.0.1:8090) instead of the VPS; Task 2 (Cloudflare Pages + phone verification) deferred entirely — PROJECT.md 'Phase 1 dev proceeds local-first' decision — VPS DNS/SSH and Cloudflare Pages project not yet provisioned
- [Phase 01]: Observed PocketBase users-collection authToken.duration default is 432000s (5 days), not 7d/14d as sources disagreed — Directly measured against a fresh local PocketBase v0.40.1 instance before applying the 90-day override migration; resolves 01-RESEARCH.md Open Question 1
- [Phase 01]: Plan 01-02 router = react-router-dom 7.18.3 (research-sanctioned alternative to TanStack Router)
- [Phase 01]: ACCT-04 (password reset) is satisfied by docs/pocketbase-runbook.md — a manual superuser-edits-users-record path keyed to the account email (D-08); no in-app recovery, no signup path anywhere (D-07)
- [Phase 01]: Child name bound fixed at 100 in both the children migration and src/schemas/child.ts (test asserts they match); newRecordId length written as 3*5 to not trip the noLimitLiterals 15/35 guard
- [Phase 01]: Observed PocketBase duplicate-id error is HTTP 400 with data.id.code='validation_not_unique' (closes RESEARCH A3/A4); client-supplied 15-char id honoured verbatim — recorded in deploy/README.md
- [Phase 01]: 01-03 Task 3 two-phone cross-device human-check DEFERRED (local-first) to the follow-up VPS deploy plan; Tasks 1-2 + Task 3 implementation + all automated verify ran in full against local PocketBase
- [Phase 01]: PocketBase v0.40.1 ships settings.rateLimits.enabled = false; migration 1756400800 flips it on so the *:auth 2-req/3s limiter throttles brute-force. Verified live: failed-login burst went from 0x 429 to 13x 429.
- [Phase 02]: Task 1 resolved Option A: entries start_date/end_date as PocketBase date columns, child/parent as relation (maxSelect 1, cascadeDelete false), status fields as plain text with the enum in zod only
- [Phase 02]: 02-01: A1 RESOLVED live — the plain-object relation field form works in a v0.40.1 JS migration, no RelationField constructor fallback needed
- [Phase 02]: 02-01: A2 RESOLVED live — a bare YYYY-MM-DD string round-trips a required PocketBase date column; no text-column fallback needed (deploy/README.md records it)
- [Phase 02]: 02-01: entries.deleteRule is GRANTED (contrast children/parents/year_configs null); src/guards/entriesApiSurface.test.ts fences the delete call to the entries collection only
- [Phase 02]: 02-01: verify-entries-collection.sh asserts unauthenticated GET-lockout as 'zero rows returned' — PocketBase applies a non-null listRule as a row filter (200 + empty items), same as children

### Pending Todos

[From .planning/todos/pending/ — ideas captured during sessions]

None yet.

### Blockers/Concerns

[Issues that affect future work]

- REQUIREMENTS.md originally stated 41 v1 requirements; the actual count is 44. Corrected in the traceability section.
- Phase 3 is the highest-risk area: the quota engine needs year-boundary, DST (29 Mar / 25 Oct 2026), non-EU `TZ`, overlap and limit-boundary fixtures before it can be trusted.
- Phase 4 needs a real iPhone for install, offline and update-flow testing — secure the device before that phase begins.
- Phase 1 not yet verifiable end-to-end: Task 2 (public frontend publish + real phone sign-in) fully deferred, and Task 1's VPS/Traefik/pb_data-container-recreate criteria are unverified — a follow-up plan must provision the Hetzner VPS, serve the SPA from PocketBase `pb_public/` (same-origin, no CORS — supersedes Cloudflare Pages per PROJECT.md 2026-09-08), and re-run these.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260829-sm8 | Fix CR-01 + WR-01/02/03 + WR-06 from 01-REVIEW.md (close PocketBase users self-registration; keep children list through failed refetch; route 401 to /login; reset stale save errors; guard the users collection) | 2026-08-29 | 074635a | [260829-sm8-fix-cr-01-wr-01-02-03-from-planning-phas](./quick/260829-sm8-fix-cr-01-wr-01-02-03-from-planning-phas/) |
| 260829-ueo | Fix T-01-01 (enable PocketBase login rate limiting via migration 1756400800) + T-01-06 watch-item doc + T-01-18 children-API delete-call guard, from the Phase 01 security audit | 2026-08-29 | e7fd426 | [260829-ueo-fix-t-01-01-enable-pocketbase-rate-limit](./quick/260829-ueo-fix-t-01-01-enable-pocketbase-rate-limit/) |
| 260908-cf | Remove Cloudflare Pages from project docs; frontend served from PocketBase pb_public/ on the VPS (same-origin, no CORS) | 2026-09-08 | c2c6a6f | (fast — no dir) |

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-09-12
Stopped at: Phase 3 UI-SPEC approved — UI-SPEC gate cleared
Resume file: run /gsd-plan-phase 3 (research, validation, and UI-SPEC are all committed and will be reused)

Phase 3 planning progress:
- 03-RESEARCH.md written + committed (481cb58) — HIGH confidence, no new deps, no migration.
  Flagged for the planner/user: A1 per-parent cap = distinct-date union vs arithmetic sum;
  A2 fallback direction for a year before the earliest year_configs row;
  CI gap: deploy.yml runs `npm test` only, not `npm run test:tz`.
- 03-VALIDATION.md written + committed (c069fbf) — Wave 0 = ~10 new test files under
  src/lib/quota/ + *.flows.test.tsx, all must pass under `npm run test:tz`.
- 03-UI-SPEC.md written (752e633) — quota grid, three state treatments (near/at_limit/over),
  year switcher, needs-attention list, Settings "Yearly limits"/"Parent names" sections,
  over-limit save dialog. gsd-ui-checker verified all 6 dimensions PASS, 0 blocking issues
  (no revision loop needed). Post-approval ui-consideration-probe run (8eb9a3c) found 2
  state-coverage rows the manual pass missed (Year switcher overflow — dismissed;
  Needs-attention list partial — resolved); both added, 49 considerations total, 0 unresolved.
- Next: /gsd-plan-phase 3.

Note: .planning/phases/01-shared-household-account/.continue-here.md is STALE (dated
2026-08-29T12:30, pre-CR-01-fix). CR-01 was closed (commits 6fc98ae, 29b1227) and
/gsd-secure-phase 01 ran SECURED afterward. Phase 01 remaining work = follow-up infra
plan only (VPS deploy + SPA served from PocketBase pb_public/ + two-phone UAT).
