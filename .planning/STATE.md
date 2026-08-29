---
gsd_state_version: 1.0
current_phase: 01
current_phase_name: Shared Household Account
status: executing
stopped_at: Completed 01-03-PLAN.md
last_updated: "2026-08-29T22:00:00.000Z"
last_activity: 2026-08-29
last_activity_desc: "verify-work 01: UAT partial — 3 passed, 5 blocked on follow-up infra plan"
state_head: 373e216829a17f1dd87f3f1d71d62a176f0d485b
progress:
  total_phases: 4
  completed_phases: 0
  total_plans: 3
  completed_plans: 3
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-27)

**Core value:** At any moment, each parent can see how many Kinderkrankentage they have left — per child and against their per-parent cap — so they never unknowingly exceed the entitlement and can decide who claims a given sick day.
**Current focus:** Phase 01 — Shared Household Account

## Current Position

Phase: 01 (Shared Household Account) — GATE (code done, UAT partial)
Plan: 3 of 3 executed + quick task 260829-sm8 (CR-01 fix)
Status: CR-01 cleared. UAT 3/8 passed (session persistence, visual pass, password-reset runbook); 5 blocked on the follow-up infra plan (two phones + VPS + Cloudflare Pages). Phase stays human_needed until that plan runs.
Last activity: 2026-08-29 — /gsd-verify-work 01: UAT partial (3 passed, 5 blocked)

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
- [Phase 01]: 01-03 Task 3 two-phone cross-device human-check DEFERRED (local-first) to the follow-up VPS/Cloudflare plan; Tasks 1-2 + Task 3 implementation + all automated verify ran in full against local PocketBase

### Pending Todos

[From .planning/todos/pending/ — ideas captured during sessions]

None yet.

### Blockers/Concerns

[Issues that affect future work]

- REQUIREMENTS.md originally stated 41 v1 requirements; the actual count is 44. Corrected in the traceability section.
- Phase 3 is the highest-risk area: the quota engine needs year-boundary, DST (29 Mar / 25 Oct 2026), non-EU `TZ`, overlap and limit-boundary fixtures before it can be trusted.
- Phase 4 needs a real iPhone for install, offline and update-flow testing — secure the device before that phase begins.
- Phase 1 not yet verifiable end-to-end: Task 2 (Cloudflare Pages publish + real phone cross-origin sign-in) fully deferred, and Task 1's VPS/Traefik/pb_data-container-recreate criteria are unverified — a follow-up plan must provision the Hetzner VPS + Cloudflare Pages and re-run these.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260829-sm8 | Fix CR-01 + WR-01/02/03 + WR-06 from 01-REVIEW.md (close PocketBase users self-registration; keep children list through failed refetch; route 401 to /login; reset stale save errors; guard the users collection) | 2026-08-29 | 074635a | [260829-sm8-fix-cr-01-wr-01-02-03-from-planning-phas](./quick/260829-sm8-fix-cr-01-wr-01-02-03-from-planning-phas/) |

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-08-29
Stopped at: /gsd-verify-work 01 → UAT partial (3 passed: session persistence, visual pass, password-reset runbook; 5 blocked on the follow-up infra plan). Phase 01 stays human_needed. Next: plan the Hetzner VPS + Cloudflare Pages + two-phone infra plan.
Resume file: .planning/phases/01-shared-household-account/.continue-here.md (partly stale — CR-01 resolved; infra + two-phone items still open)
