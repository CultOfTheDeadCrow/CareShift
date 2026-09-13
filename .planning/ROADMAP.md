# Roadmap: CareShift

## Overview

CareShift grows from a shared login into a household quota tracker in four vertical slices,
each one usable by the two parents on their own phones. Phase 1 stands up the EU-hosted
backend and the one shared account, and locks the data-model decisions that are expensive to
reverse — date-only columns, per-year limit rows, and a recovery email on a shared credential.
Phase 2 makes it a real sick-day journal: log, correct, filter and mark up episodes with their
doctor's-note and insurance status. Phase 3 delivers the core value — the derived
children x parents quota grid, year-scoped configurable limits, and the near-limit and
missing-paperwork alerts — and is where the counting engine earns its fixture test suite.
Phase 4 puts the finished shell on both home screens, makes it readable without a connection,
and lets a year's claims be exported for the Krankenkasse.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Shared Household Account** - Both parents sign in to one EU-hosted account and manage the household's children
- [ ] **Phase 2: Sick-Day Logging & Paperwork** - Record, correct and review every sick-day episode with its doctor's-note and insurance status
- [x] **Phase 3: Quota Overview, Limits & Alerts** - See days used and left per child and against each parent's cap, for any year, with warnings before running out (completed 2026-09-13)
- [ ] **Phase 4: Home-Screen App, Offline Viewing & Year Summary** - Install to both phones, read last-synced data offline, and export a year's claims

## Phase Details

### Phase 1: Shared Household Account

**Goal**: Both parents can sign in on their own phone to one shared, EU-hosted household account and manage the list of children they track.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: ACCT-01, ACCT-02, ACCT-03, ACCT-04, ACCT-05, CHILD-01, CHILD-02, CHILD-03, CHILD-04, CHILD-05
**Success Criteria** (what must be TRUE):

  1. Both parents sign in with the same email and password on their own phone, and signing in on one phone does not sign the other out.
  2. Closing and reopening the app on either phone lands on the household's data without re-entering the password, and a sign-out control is reachable from any screen and genuinely ends that device's session.
  3. A child added on one phone appears on the other; a child can carry an optional birthdate, be renamed, have its birthdate changed, and be removed from the active list without its record being erased.
  4. A forgotten password can be reset (v1: manually via the PocketBase Admin UI, keyed by the account's recovery email — no automated email flow required, per 01-CONTEXT.md D-08), and the reset credentials work on both phones.

**Plans**: 3/3 plans executed

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Tracer: one shared login end to end, browser to self-hosted PocketBase on the VPS, with the SPA served from PocketBase `pb_public/` on that same VPS (same-origin, no CORS), and the SDK-seam / quota-literal / date-as-string conventions locked

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — Design token contract, hand-built primitives, the real login screen, the app shell with bottom nav and auth gate, sign-out, and the manual password-reset runbook

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03-PLAN.md — Children slice end to end: the three collections with explicit rules and seeds, the api surface with idempotent create and soft archive, and the Children screen with cross-device sync

**UI hint**: yes

**Carries irreversible decisions** — these must be settled inside this phase, not deferred:

- **Date-only column types.** Sick dates are stored as DB `DATE` / `"YYYY-MM-DD"` strings end to end, never timestamps. Migrating away from timestamps later means auditing every entry near a year boundary (PITFALLS 2).
- **Per-year limits model.** Limits live in year-keyed rows (`{year, perChildLimit, perParentCap}`), never a single mutable settings row and never literals in code. A global limit row silently rewrites historical years when edited (PITFALLS 5).
- **Shared-account auth with recovery email.** Multiple concurrent device sessions on one credential, individually revocable if possible (PocketBase's stateless token auth needs research to confirm what "individually revocable" can mean in practice — see 01-CONTEXT.md D-09), plus one recovery email on file. A single-session default makes the two parents fight over the session; no recovery email means permanent household lockout (PITFALLS 17).
- **EU data residency.** Self-hosted PocketBase on the user's own Hetzner VPS (changed 2026-08-28 from Appwrite Cloud, Frankfurt — see 01-CONTEXT.md D-01 and 01-01-SUMMARY.md). No third-party company in the data path, no analytics, no third-party fonts, no non-EU services touching sick-day data — this is GDPR Art. 9 special-category data (PITFALLS 18).
- Entries carry client-generated UUIDs and an `updated_at` from the server, so a retried create is a no-op and a stale-edit guard stays cheap to add later (PITFALLS 10, 11).

### Phase 2: Sick-Day Logging & Paperwork

**Goal**: Either parent can record, correct and review every sick-day episode, along with where its doctor's note and insurance submission stand.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: LOG-01, LOG-02, LOG-03, LOG-04, LOG-05, LOG-06, LOG-07, LOG-08, LOG-09, LOG-10, DOC-01, DOC-02, DOC-03
**Success Criteria** (what must be TRUE):

  1. A parent logs an episode by choosing child, parent, start date and end date — including a single-day episode and a backfilled date earlier in the current year — and it shows up on the other phone.
  2. From the home screen a sick day is recorded in two taps, defaulting to today and the last-used child, and its details can be adjusted straight afterward.
  3. Saving an episode whose range crosses 31 December is refused with an instruction to split it into two, and saving one that overlaps an existing episode for the same child warns first and still lets the parent proceed.
  4. Any field of a logged episode can be edited, an episode can be deleted, and the history list shows episodes newest-first with filters by child, by parent and by year.
  5. Each episode's doctor's-note status (not needed / pending / received) and submission status (not submitted / submitted / reimbursed) can be set and changed from both the episode detail and the history list.

**Plans**: 3/3 plans executed

Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Tracer: the `entries` collection live and probed on PocketBase, the additive `src/api/entries.ts` seam, and one sick day logged from `/log` and read back on a newest-first `/history`

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — The `/log` lifecycle: cross-year and range validation, edit mode as the detail view, both paperwork statuses, the same-child overlap warning, and hard delete behind a confirm dialog

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-03-PLAN.md — Review and speed: child/parent/year filters with both empty states, status badges plus the inline `StatusSheet` bottom sheet, and two-tap quick-log from Overview

**UI hint**: yes

Notes:

- Every calendar day in a range counts as one — no working-day, weekend or holiday adjustment. The entry form carries the honest one-liner that this may be stricter than the legal entitlement and is not legal advice, and defaults to a single day rather than a wide range (PITFALLS 13).
- Overlap is a warning, not a block; backfill and legal edge cases must stay recordable.

### Phase 3: Quota Overview, Limits & Alerts

**Goal**: At any moment each parent can see how many Kinderkrankentage they have used and have left — per child and against their overall cap — for any year, and is warned before they run out or before paperwork slips.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: QUOTA-01, QUOTA-02, QUOTA-03, QUOTA-04, QUOTA-05, QUOTA-06, QUOTA-07, CONF-01, CONF-02, CONF-03, CONF-04, ALERT-01, ALERT-02, ALERT-03, ALERT-04
**Success Criteria** (what must be TRUE):

  1. The home screen shows a children x parents grid where every cell reads days used against that child's per-parent limit, plus a row per parent giving total days used across all children against the overall cap, for the selected year.
  2. Switching the displayed year shows that year's episodes counted against that year's limits; past years stay viewable and are unchanged by anything logged in the current year, and 1 January starts the new year empty with no reset step and no data loss.
  3. The per-child limit and per-parent cap can be set for a year, start from 15 and 35, carry into a new year as its starting values, and editing one year's numbers leaves every other year's figures untouched — with the UI noting these are user-set numbers, not legal advice.
  4. When a parent is at or near a per-child limit or the overall cap the overview flags it, and saving an episode that pushes them over shows a clear warning but still saves.
  5. A "needs attention" list on the overview shows every episode whose doctor's note is still pending or that has not been submitted, and both it and the near-limit flags recompute on app open — deleting or editing an episode clears a flag that no longer applies.

**Plans**: 5/5 plans executed

Plans:
**Wave 1**

- [x] 03-01-PLAN.md — Tracer: the `src/lib/quota/` engine end to end, `listYearConfigs` + `useYearConfigs`, and a real Overview grid showing each child's distinct-date `used / limit` for the current year, with load/error/empty states and `npm run test:tz` in CI

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02-PLAN.md — The quota state engine (`ok`/`near`/`at_limit`/`over` with the two fixed thresholds), the three visual treatments plus the `Warning` glyph, and the Overall cap card

**Wave 3** *(blocked on Wave 2 completion; 03-03 and 03-04 run in parallel)*

- [x] 03-03-PLAN.md — Year switcher (union option list, defaults to today's year) and the derived "Needs attention" list, with every Overview section following the selected year
- [x] 03-04-PLAN.md — `findOverLimit` and the over-limit save gate: a second confirm dialog in the `/log` flow that warns and still saves

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 03-05-PLAN.md — Settings "Yearly limits" and "Parent names": zod-validated config writes with duplicate-year recovery, the carried-forward note, the not-legal-advice disclaimer, and a live PocketBase probe

**UI hint**: yes

**Highest-value, highest-risk area — needs its own focused attention.** This is the phase the
whole product exists for, and most of the researched pitfalls live in it. The quota engine is one
pure function (`usedDays(parent, child, year)`) used everywhere, counting **distinct
`YYYY-MM-DD` dates**, not range lengths, with inclusive endpoints and `remaining = max(0, limit - used)`.
Counts are derived on every read; no stored counters, no annual reset job.

**Test fixtures are non-negotiable** — plan a substantial share of this phase on them:

- **Year boundaries:** a 30 Dec -> 2 Jan illness (entered as two episodes per the Phase 2 rule) contributes the right days to each year; a clock rolled forward to 1 Jan shows the new year at zero with the prior year intact.
- **DST:** ranges spanning 29 Mar 2026 and 25 Oct 2026 count correctly — no fractional or off-by-one days from millisecond arithmetic.
- **Timezone:** the suite runs green under a non-EU `TZ` (e.g. `TZ=America/Los_Angeles`); January entries must not shift into December.
- **Overlap:** two overlapping episodes for the same parent+child+date count that date once, not twice.
- **Boundary math:** used = limit-1, used = limit, used = limit+3 all render sensible used / remaining / over states, and the near-limit alert fires with `<=`, not `===`.
- **Configurable limits:** adding a 2027 limits row leaves the 2026 overview identical; no `15` or `35` literals anywhere in application code.
- **Both meters:** a parent under the per-child limit on every child but over the per-parent cap triggers the cap alert.

Alerts are in-app derived state recomputed on open — no push, no background jobs, no `alerts`
table with a `shown` flag.

### Phase 4: Home-Screen App, Offline Viewing & Year Summary

**Goal**: The finished app installs onto both parents' home screens, opens and shows the last-synced numbers with no connection, and can hand over a year's claims for the Krankenkasse.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: PWA-01, PWA-02, PWA-03, PWA-04, EXP-01, EXP-02
**Success Criteria** (what must be TRUE):

  1. Both parents install the app to their phone home screen with its own icon and name — verified on Android and on a real iPhone, including the re-login that follows an iOS install.
  2. With the phone in airplane mode the installed app still opens and shows the last-synced overview and history, labelled as offline with the time it last synced.
  3. While offline, every control that would change data is disabled with a clear "you're offline" explanation, so no edit is silently accepted and lost.
  4. After a new version is deployed, an already-installed app picks it up on next open instead of staying on the old build.
  5. For a chosen year the app produces a per-child summary listing each claimed episode with its dates, day count, parent and both paperwork statuses, and that summary can be saved or shared from the phone.

**Plans**: 4/4 plans executed
**UI hint**: yes

Plans:
**Wave 1**

- [x] 04-01-PLAN.md — Tracer: the built app becomes an installable, silently self-updating PWA whose last-synced data survives a cold, network-less open, plus the app-wide offline/staleness banner

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-02-PLAN.md — Install UX on both platforms: the `src/platform/` seam, the Android install button and the iOS Share-then-Add-to-Home-Screen banner, the one-time offline-ready toast, and the permanent Settings "Install app" section

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04-03-PLAN.md — Offline mutation gate across all six write controls, one shared hook and one shared sentence, fenced by a source-scan guard

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 04-04-PLAN.md — Year summary export: the pure per-child grouping, the `/summary` print-styled screen with `window.print()` and the plain-text share/clipboard fallback, and the Settings entry point

Notes:

- PWA packaging comes last on purpose: the shell that gets precached should be the finished one (ARCHITECTURE build order, item 6).
- `index.html` is served network-first with a revisioned precache manifest — never cache-first — or installed users are stranded on an old build forever (PITFALLS 8).
- Offline is read-only. No mutation queue, no sync engine: local storage is a disposable cache, the server is the source of truth. iOS evicts script-writable storage, so nothing unsent may ever live only in IndexedDB (PITFALLS 9).
- iOS real-device testing is required, not optional — there is no `beforeinstallprompt` on iOS, so the app must detect iOS Safari and show explicit "tap Share -> Add to Home Screen" instructions (PITFALLS 14).

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Shared Household Account | 3/3 | In Progress|  |
| 2. Sick-Day Logging & Paperwork | 3/3 | In Progress|  |
| 3. Quota Overview, Limits & Alerts | 5/5 | Complete    | 2026-09-13 |
| 4. Home-Screen App, Offline Viewing & Year Summary | 4/4 | In Progress|  |

## Requirement Coverage

All 44 v1 requirements are mapped to exactly one phase. v2 (AGE-01..03, OFF-01..02, NOTF-01,
INS-01, ALERT-05) and out-of-scope items are deliberately unmapped.

| Category | Requirements | Phase |
|----------|--------------|-------|
| Account & Sync | ACCT-01 … ACCT-05 (5) | Phase 1 |
| Children | CHILD-01 … CHILD-05 (5) | Phase 1 |
| Logging Sick Days | LOG-01 … LOG-10 (10) | Phase 2 |
| Paperwork Status | DOC-01 … DOC-03 (3) | Phase 2 |
| Quota & Overview | QUOTA-01 … QUOTA-07 (7) | Phase 3 |
| Limits Configuration | CONF-01 … CONF-04 (4) | Phase 3 |
| Alerts | ALERT-01 … ALERT-04 (4) | Phase 3 |
| PWA | PWA-01 … PWA-04 (4) | Phase 4 |
| Export | EXP-01 … EXP-02 (2) | Phase 4 |

**Coverage: 44 / 44 mapped, 0 orphaned, 0 duplicated.**

---
*Roadmap created: 2026-08-27*
