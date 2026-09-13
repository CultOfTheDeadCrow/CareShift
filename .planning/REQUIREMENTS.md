# Requirements: CareShift

**Defined:** 2026-08-27
**Core Value:** At any moment, each parent can see how many Kinderkrankentage they have left — per child and against their per-parent cap — so they never unknowingly exceed the entitlement and can decide who claims a given sick day.

## v1 Requirements

Requirements for initial release. Each maps to a roadmap phase.

### Account & Sync

- [x] **ACCT-01**: Two parents can sign in to one shared account with email and password
- [x] **ACCT-02**: The session persists across app restarts on each device (no re-login every visit)
- [x] **ACCT-03**: Both devices see the same data; a change on one appears on the other after sync
- [x] **ACCT-04**: The account has one recovery email that can be used to reset a lost password
- [x] **ACCT-05**: User can sign out from any screen

### Children

- [x] **CHILD-01**: User can add a child with a name
- [x] **CHILD-02**: User can optionally record a child's birthdate
- [x] **CHILD-03**: User can edit a child's name and birthdate
- [x] **CHILD-04**: User can remove a child (past entries for that child remain in history)
- [x] **CHILD-05**: User can see the list of children

### Logging Sick Days

- [x] **LOG-01**: User can log a sick-day episode by choosing the child, the parent who stayed home, and a start and end date
- [x] **LOG-02**: A single-day episode is entered by setting start and end to the same date
- [x] **LOG-03**: Each calendar day in the episode's date range counts as one day toward the quota (no working-day, weekend, or holiday adjustment)
- [ ] **LOG-04**: User can pick past dates within the current calendar year, so days already taken this year can be backfilled
- [ ] **LOG-05**: The app rejects an episode whose date range crosses a calendar-year boundary and tells the user to split it
- [ ] **LOG-06**: User can edit any field of a logged episode
- [ ] **LOG-07**: User can delete a logged episode
- [x] **LOG-08**: User can view the history of logged episodes, most recent first, filterable by child, by parent, and by year
- [ ] **LOG-09**: When a new or edited episode overlaps an existing one for the same child, the app warns the user before saving
- [ ] **LOG-10**: Quick-log — from the home screen the user can record a sick day in two taps, defaulting to today and the last-used child, and adjust details afterward

### Paperwork Status

- [x] **DOC-01**: Each episode carries a doctor's-note (Kinderkrankenschein / Muster 21) status: not needed / pending / received
- [x] **DOC-02**: Each episode carries an insurance-submission status: not submitted / submitted / reimbursed
- [ ] **DOC-03**: User can update either status from the episode detail and from the history list

### Quota & Overview

- [x] **QUOTA-01**: For a given year, the app shows each parent's days used and days remaining for each child, against the per-child limit
- [x] **QUOTA-02**: For a given year, the app shows each parent's total days used across all children against the per-parent overall cap
- [x] **QUOTA-03**: The home screen is a combined overview: children × parents, each cell showing used / limit, plus a per-parent overall-cap row
- [x] **QUOTA-04**: All counts are derived from logged episodes filtered by year — no stored counters, no destructive annual reset
- [x] **QUOTA-05**: User can switch the displayed year; past years remain viewable and unchanged
- [x] **QUOTA-06**: On 1 January the current-year view starts empty automatically
- [x] **QUOTA-07**: When saving an episode that would put a parent over a per-child limit or the per-parent cap, the app shows a clear warning but still allows the save

### Limits Configuration

- [x] **CONF-01**: User can set the per-child per-parent day limit and the per-parent overall cap
- [x] **CONF-02**: Limits are stored per calendar year, so changing them for one year does not alter another year's counts
- [x] **CONF-03**: A new year inherits the previous year's limits as its starting values, editable afterward
- [x] **CONF-04**: Defaults are 15 per child and 35 per parent (the 2024–2026 rule); the UI notes these numbers are user-set, not legal advice

### Alerts

- [x] **ALERT-01**: The overview flags when a parent is near a per-child limit (at or below a small fixed number of days remaining)
- [x] **ALERT-02**: The overview flags when a parent is near the per-parent overall cap
- [x] **ALERT-03**: A "needs attention" list surfaces episodes whose doctor's-note is still pending or whose submission status is "not submitted"
- [x] **ALERT-04**: Alerts are in-app derived state, recomputed when the app opens — no push notifications, no background jobs

### Export

- [x] **EXP-01**: User can produce a per-child summary for a chosen year listing each claimed episode with its dates, day count, parent, and both paperwork statuses
- [x] **EXP-02**: The summary can be saved or shared from the device (e.g. printable view or file)

### PWA

- [x] **PWA-01**: The app can be installed to a phone home screen with an icon and name
- [x] **PWA-02**: When offline, the app opens and shows the last-synced data read-only
- [x] **PWA-03**: When offline, actions that change data are disabled with a clear "you're offline" message
- [x] **PWA-04**: After a new version is deployed, an installed app picks it up without a stale shell

## v2 Requirements

Deferred to future release. Tracked but not in the current roadmap.

### Eligibility

- **AGE-01**: App stops counting a child's days from their 12th birthday, keeping earlier days in that year
- **AGE-02**: App notifies when a child's eligibility ends this year
- **AGE-03**: Override flag for a disabled child who has no age limit

### Offline & Notifications

- **OFF-01**: User can log and edit episodes while offline; changes sync when back online
- **OFF-02**: Sync conflicts between the two devices are resolved predictably
- **NOTF-01**: Optional web push for near-limit and missing-paperwork alerts

### Insight

- **INS-01**: "At this rate" projection using prior-year usage
- **ALERT-05**: User-configurable alert thresholds

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Native iOS/Android app | PWA is sufficient for a two-person household; Capacitor is a later escape hatch |
| Working-day / weekend / public-holiday math | User chose to count every logged day as one |
| Automatic public-holiday exclusion by Bundesland | 16 changing holiday calendars for marginal accuracy |
| Separate accounts / per-user auth / co-parents across two households | One shared login only |
| Additional caregivers (grandparents, nanny) | Only the two parents have a §45 entitlement |
| Day transfers between parents | Rare, needs employer consent; log the day under whoever took it |
| Half-day logging | Not needed; doubles model complexity |
| Employer-HR / Krankenkasse integration | No standard API across ~95 funds; manual status flags only |
| Fairness / "whose turn" balancing | This is quota tracking, not load balancing |
| Benefit / wage-amount calculation | App tracks days, not money |

## Traceability

Which phases cover which requirements. Populated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ACCT-01 | Phase 1 | Complete |
| ACCT-02 | Phase 1 | Complete |
| ACCT-03 | Phase 1 | Complete |
| ACCT-04 | Phase 1 | Complete |
| ACCT-05 | Phase 1 | Complete |
| CHILD-01 | Phase 1 | Complete |
| CHILD-02 | Phase 1 | Complete |
| CHILD-03 | Phase 1 | Complete |
| CHILD-04 | Phase 1 | Complete |
| CHILD-05 | Phase 1 | Complete |
| LOG-01 | Phase 2 | Complete |
| LOG-02 | Phase 2 | Complete |
| LOG-03 | Phase 2 | Complete |
| LOG-04 | Phase 2 | Pending |
| LOG-05 | Phase 2 | Pending |
| LOG-06 | Phase 2 | Pending |
| LOG-07 | Phase 2 | Pending |
| LOG-08 | Phase 2 | Complete |
| LOG-09 | Phase 2 | Pending |
| LOG-10 | Phase 2 | Pending |
| DOC-01 | Phase 2 | Complete |
| DOC-02 | Phase 2 | Complete |
| DOC-03 | Phase 2 | Pending |
| QUOTA-01 | Phase 3 | Complete |
| QUOTA-02 | Phase 3 | Complete |
| QUOTA-03 | Phase 3 | Complete |
| QUOTA-04 | Phase 3 | Complete |
| QUOTA-05 | Phase 3 | Complete |
| QUOTA-06 | Phase 3 | Complete |
| QUOTA-07 | Phase 3 | Complete |
| CONF-01 | Phase 3 | Complete |
| CONF-02 | Phase 3 | Complete |
| CONF-03 | Phase 3 | Complete |
| CONF-04 | Phase 3 | Complete |
| ALERT-01 | Phase 3 | Complete |
| ALERT-02 | Phase 3 | Complete |
| ALERT-03 | Phase 3 | Complete |
| ALERT-04 | Phase 3 | Complete |
| PWA-01 | Phase 4 | Complete |
| PWA-02 | Phase 4 | Complete |
| PWA-03 | Phase 4 | Complete |
| PWA-04 | Phase 4 | Complete |
| EXP-01 | Phase 4 | Complete |
| EXP-02 | Phase 4 | Complete |

**Coverage:**

- v1 requirements: 44 total
- Mapped to phases: 44 ✓
- Unmapped: 0

*Note: the pre-roadmap count of 41 was a miscount — the nine categories total 44
(ACCT 5, CHILD 5, LOG 10, DOC 3, QUOTA 7, CONF 4, ALERT 4, EXP 2, PWA 4).*

---
*Requirements defined: 2026-08-27*
*Last updated: 2026-08-27 after roadmap traceability mapping*
