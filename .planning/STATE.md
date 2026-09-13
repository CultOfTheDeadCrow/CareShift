---
gsd_state_version: 1.0
current_phase: 4
current_phase_name: Home-Screen App, Offline Viewing & Year Summary
status: planning
stopped_at: Phase 4 context gathered
last_updated: "2026-09-13T10:10:45.832Z"
last_activity: 2026-09-13
last_activity_desc: Phase 4 context gathered via discuss-phase; user chose to defer Phase 1's VPS-deploy follow-up
state_head: 10bdd5663f81d37f79ad0898a8144ac320828595
progress:
  total_phases: 4
  completed_phases: 1
  total_plans: 11
  completed_plans: 11
  percent: 25
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-09-13)

**Core value:** At any moment, each parent can see how many Kinderkrankentage they have left — per child and against their per-parent cap — so they never unknowingly exceed the entitlement and can decide who claims a given sick day.
**Current focus:** Phase 4 — Home-Screen App, Offline Viewing & Year Summary. Context gathered 2026-09-13; ready to plan. (Phase 1's deferred VPS-deploy follow-up is still open but was explicitly deferred by the user in favor of Phase 4 — see Blockers/Concerns. `phase.complete`'s "next phase" resolver will keep pointing at Phase 1 until that checkbox is addressed; this is expected, not a bug.)

## Current Position

Phase: 4 — Home-Screen App, Offline Viewing & Year Summary
Plan: Not started
Status: Context gathered, ready to plan
Last activity: 2026-09-13 — Phase 4 context gathered (discuss-phase: offline/staleness indicator, update rollout, install prompt UX)

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**

- Total plans completed: 5
- Average duration: —
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 03 | 5 | - | - |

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
| Phase 03 P01 | 20m | 2 tasks | 19 files |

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
- Phase 4 needs a real iPhone for install, offline and update-flow testing — secure the device before that phase begins.
- Phase 1 not yet verifiable end-to-end: Task 2 (public frontend publish + real phone sign-in) fully deferred, and Task 1's VPS/Traefik/pb_data-container-recreate criteria are unverified — a follow-up plan must provision the Hetzner VPS, serve the SPA from PocketBase `pb_public/` (same-origin, no CORS — supersedes Cloudflare Pages per PROJECT.md 2026-09-08), and re-run these. This is the ONLY reason Phase 1's ROADMAP checkbox is unchecked and `phase.complete` resolved "next phase" back to Phase 1 after Phase 3 finished (2026-09-13) — it is not a request to re-plan or rebuild Phase 1's shared-account/children feature, which is fully built and shipped.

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

Last session: 2026-09-13T10:10:45.772Z
Stopped at: Phase 4 context gathered
Resume file: .planning/phases/04-home-screen-app-offline-viewing-year-summary/04-CONTEXT.md

Phase 3 closed out 2026-09-13:

- All 5 plans executed and merged (03-01 tracer slice through 03-05 Settings config),
  365/365 tests passing under both host TZ and `America/Los_Angeles`, lint/typecheck clean.

- Code review (03-REVIEW.md) found 4 warnings + 4 info, no blockers; all 4 warnings fixed
  and verified (03-REVIEW-FIX.md, commits `4669c01`/`8d346a8`/`f72a382`/`841af54`).

- Full 8-item human UAT (03-UAT.md) passed, including the household's explicit confirmation
  of the per-parent-cap "distinct-date union" semantics and 3 judgment-tier policy sign-offs.
  The 4 visual "Check C" truncation checks were verified via a throwaway static HTML repro
  (published as a Claude artifact, built from the project's real component CSS) rather than
  standing up full local infra for a pixel check — no code or product artifact depends on it.

- Security audit (03-SECURITY.md) closed all 25 registered threats (20 mitigated, 4 accepted,
  5× not-applicable for zero new dependencies) via L1/ASVS-1 grep-depth verification.

- REQUIREMENTS.md traceability corrected for CONF-01/02/04 (a prior wave's tracking commit
  had only updated ROADMAP.md).

- PROJECT.md evolved: 7 requirements moved to Validated, 2 new decisions logged (per-parent-cap
  semantics, three-tier quota-state escalation).

Next: see the "Current focus" note above — `phase.complete` resolved the roadmap's next
incomplete phase back to **Phase 1**, solely because of its deferred VPS-deploy/two-phone
follow-up (Phase 1's actual account/children feature is done and shipped). Decide whether to
tackle that infra follow-up now or move on to planning Phase 4 and revisit Phase 1's deploy
gap later — both are reasonable; this is a product/ops sequencing call, not a code question.
