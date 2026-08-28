---
gsd_state_version: 1.0
current_phase: 01
current_phase_name: Shared Household Account
status: blocked
stopped_at: Phase 01 context updated for backend change (Appwrite -> self-hosted PocketBase); replan needed
last_updated: "2026-08-28T19:32:10.837Z"
last_activity: 2026-08-28
last_activity_desc: Phase 01 halted — Appwrite Cloud rejected (US-incorporated), D-01 reopened
state_head: ed1d6678017e7584dddb17cca0e1821c62bf9231
progress:
  total_phases: 4
  completed_phases: 0
  total_plans: 3
  completed_plans: 1
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-08-27)

**Core value:** At any moment, each parent can see how many Kinderkrankentage they have left — per child and against their per-parent cap — so they never unknowingly exceed the entitlement and can decide who claims a given sick day.
**Current focus:** Phase 01 — Shared Household Account

## Current Position

Phase: 01 (Shared Household Account) — READY TO EXECUTE
Plan: 1 of 2 (01-01 halted at Task 1)
Status: Blocked — backend decision (D-01) reopened, awaiting re-evaluation
Last activity: 2026-08-28 — Phase 01 halted; Appwrite Cloud rejected as backend (US-incorporated)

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

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- **REOPENED 2026-08-28**: Backend was Appwrite Cloud (Frankfurt) for EU residency, but at Phase 01 Task 1 the user rejected it — Appwrite Inc. is US-incorporated (Delaware); data would be Frankfurt-hosted but the company is subject to the US CLOUD Act, same as Supabase/AWS/GCP. D-01 in PROJECT.md needs re-evaluation against EU-incorporated/self-hosted alternatives before Phase 01 resumes.
- Roadmap: Backend is Appwrite Cloud (Frankfurt) for EU residency — research SUMMARY.md predates this and still names Supabase; PROJECT.md Key Decisions is authoritative. (superseded — see reopened note above)
- Roadmap: Phase 1 carries the irreversible decisions — date-only column types, per-year limits rows, shared-account auth with multiple device sessions and one recovery email.
- Roadmap: Cross-year date ranges are rejected at entry (LOG-05), so year scoping stays a plain `WHERE year = ?`; a New-Year illness is two episodes.
- Roadmap: Quota counts are always derived on read from distinct calendar dates — no stored counters, no annual reset job.

### Pending Todos

[From .planning/todos/pending/ — ideas captured during sessions]

None yet.

### Blockers/Concerns

[Issues that affect future work]

- REQUIREMENTS.md originally stated 41 v1 requirements; the actual count is 44. Corrected in the traceability section.
- Phase 3 is the highest-risk area: the quota engine needs year-boundary, DST (29 Mar / 25 Oct 2026), non-EU `TZ`, overlap and limit-boundary fixtures before it can be trusted.
- Phase 4 needs a real iPhone for install, offline and update-flow testing — secure the device before that phase begins.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-08-28T18:52:30.316Z
Stopped at: Phase 01 context updated for backend change (Appwrite -> self-hosted PocketBase); replan needed
Resume file: .planning/phases/01-shared-household-account/01-CONTEXT.md
