# Pitfalls Research

**Domain:** Offline-capable PWA for tracking a legally-defined annual quota (German Kinderkrankentage, §45 SGB V), single shared household account
**Researched:** 2026-08-27
**Confidence:** HIGH for German legal numbers and iOS PWA constraints; MEDIUM for sync-design tradeoffs (depends on final stack choice)

> Phase names below are proposed, not yet in a ROADMAP. Suggested phase vocabulary:
> **P1 Data Model & Shared Auth** · **P2 Sick-Day Logging (CRUD + validation)** · **P3 Quota Engine (counting, year-scoping, configurable limits)** · **P4 Overview & Alerts** · **P5 PWA Shell & Offline Viewing** · **P6 Offline Sync & Write Queue** · **P7 Notifications (deferred/optional)**

---

## Critical Pitfalls

### Pitfall 1: Date range assigned to a single year when it spans New Year

**What goes wrong:**
A sick period logged as 28 Dec 2025 – 3 Jan 2026 gets counted entirely against one year — usually the start year or the record's creation year. The 2026 quota is then understated (or 2025 overstated), and the parent either over-claims or refuses days they are entitled to.

**Why it happens:**
Developers store a range as `(startDate, endDate)` and compute `year = startDate.getFullYear()` once. The annual reset boundary is invisible in that model. Backfill makes it worse: an entry created in Feb 2026 for a Dec–Jan illness looks like a "2026 entry."

**How to avoid:**
Make the **day**, not the range, the unit of accounting. The quota engine should explode every entry into individual calendar dates and bucket each date by *its own* calendar year. Store entries as ranges for UX convenience if you like, but never let a range be the thing that gets summed. Write an explicit test: a Dec 30 → Jan 2 entry must contribute 2 days to each year.

**Warning signs:**
Any code path that does `entry.year` or `groupBy(startDate.year)`. A quota query that takes a `year` parameter but joins on `entries` without a per-date filter.

**Phase to address:** P3 (Quota Engine) — with a fixture entry crossing the year boundary in the test suite from day one.

---

### Pitfall 2: Storing sick dates as timestamps / `Date` objects instead of plain calendar dates

**What goes wrong:**
"1 Jan 2026" is persisted as `2026-01-01T00:00:00Z`, the server runs in UTC, the parents are in Germany (UTC+1/+2). On read it renders as "31 Dec 2025 23:00" → the day silently moves to the previous year, breaking the count exactly at the reset boundary. The same bug shifts threshold alerts and "child turned 12" checks by a day.

**Why it happens:**
ORMs and JSON default to datetime; `new Date("2026-01-01")` is parsed as UTC midnight; JS `Date` has no date-only type. Everything looks fine in local dev where server TZ == browser TZ.

**How to avoid:**
Use a **date-only** representation end to end: DB `DATE` column, API transports `"YYYY-MM-DD"` strings, client keeps them as strings or a date-only library (Temporal `PlainDate`, or `date-fns` with explicit parsing). Never construct a `Date` from a date string without pinning it to local noon. Set the DB session timezone explicitly and add a test that runs with `TZ=America/Los_Angeles` to catch drift.

**Warning signs:**
`timestamp`/`datetime` column types for sick days; `.toISOString().slice(0,10)` anywhere; off-by-one days appearing only for early-January or late-December entries.

**Phase to address:** P1 (Data Model) — the column type decision is expensive to reverse later.

---

### Pitfall 3: Counting days by millisecond arithmetic (DST off-by-one)

**What goes wrong:**
`days = (end - start) / 86_400_000` or `+ 1`. Germany switches DST on the last Sunday of March (23-hour day) and October (25-hour day). A range covering either transition returns a fractional or off-by-one day count. Also `endDate - startDate` without `+ 1` makes a single-day entry count as 0.

**Why it happens:**
Millisecond math is the obvious way to "count days." The DST edge is only hit twice a year and never in a quick manual test.

**How to avoid:**
Count by **iterating calendar dates** (increment the day component, compare `YYYY-MM-DD` strings) or use a date library's `differenceInCalendarDays(...) + 1`. Add tests: single-day entry = 1; a range spanning 29 Mar 2026 and one spanning 25 Oct 2026 both count correctly.

**Warning signs:**
`86400000`, `/ (1000*60*60*24)`, `Math.round` around a day count.

**Phase to address:** P3 (Quota Engine).

---

### Pitfall 4: Off-by-one in "days used vs. days remaining"

**What goes wrong:**
Inclusive vs. exclusive range confusion (2 Mar → 2 Mar shows as 0 or 2 days). `remaining = limit - used` renders `-1` when a parent is exactly at the limit, or the "approaching limit" alert never fires because it checks `remaining < 3` and `remaining` went straight from 3 to -2 across a multi-day entry. The overview shows "15 / 15" but also "1 day left."

**Why it happens:**
Two different formulas for the same quantity in different components; the range endpoint convention isn't written down; nobody tests the exact-boundary and over-limit cases.

**How to avoid:**
One pure function `usedDays(parent, child, year)` used everywhere. Define ranges as **inclusive of both endpoints** and document it. `remaining = max(0, limit - used)`; separately compute `overBy = max(0, used - limit)` for the warning state. Test matrix: used = limit-1, used = limit, used = limit+3.

**Warning signs:**
Quota math duplicated in API and UI; negative numbers in the UI; alert thresholds expressed as `=== 3` rather than `<= 3`.

**Phase to address:** P3 (engine) + P4 (display of remaining/over states).

---

### Pitfall 5: Hard-coding the 15 / 35 limits (or making them retroactively mutable)

**What goes wrong:**
The 15-days-per-child and 35-per-parent numbers are a COVID-era extension that has been re-legislated almost every year (baseline is 10 / 25; single parents 30 / 70 now, 20 / 50 baseline). If 2027 reverts, a hard-coded `15` is a code change under time pressure in January. Worse: if the limit is stored as one global mutable setting, editing it to the 2027 value silently rewrites what the 2025 and 2026 overview screens show — corrupting historical records.

**Why it happens:**
The numbers feel like constants. PROJECT.md already flags configurability, but "configurable" is often implemented as a single settings row, not a per-year one.

**How to avoid:**
Model limits as **year-scoped configuration**: `{ year, perChildLimit, perParentCap, singleParent: bool }`. The quota engine looks up the row for the year being displayed. Ship 2026 values as seed data; adding 2027 is a data insert, not a deploy. Never let editing a future year's limit mutate a past year's stored/derived counts.

**Warning signs:**
A literal `15` or `35` in application code; a `settings` table with a single `limit` column; no `year` on the limits model.

**Phase to address:** P1 (data model includes year-scoped limits) + P3 (engine reads them per year).

---

### Pitfall 6: Annual reset implemented as a job that zeroes counters

**What goes wrong:**
A scheduled task on 1 Jan resets stored per-parent counters. If the app isn't opened, the job server misfires, or a backfilled December entry arrives late, counts are wrong. History is lost. Re-running the job double-resets.

**Why it happens:**
"Annual reset" sounds like an action. Stored counters feel efficient.

**How to avoid:**
**Never store a counter.** Derive every count on read from the entries filtered by calendar year. "Reset" is then a non-event — 1 Jan simply has no entries yet for the new year. The only date-aware logic is "which year is the user currently looking at" (default: today's year, with a way to view prior years).

**Warning signs:**
A `used_days` column on parent/child; a cron/scheduled function mentioning "reset"; any migration that writes counts.

**Phase to address:** P3 (Quota Engine) — design as pure derivation.

---

### Pitfall 7: Child aging out mid-year is ignored

**What goes wrong:**
Eligibility ends when the child turns 12 (`Vollendung des 12. Lebensjahres`). A child with a birthday in June is only eligible Jan–June that year, but the app keeps accepting and counting July+ entries against the quota, or keeps showing "15 days available" all year. (Exception: children with disabilities have no age limit — out of scope per PROJECT but worth a note field.)

**Why it happens:**
Age is checked once ("is the child under 12?") at child-creation or app-load, not per sick date. The birthday-year is a fuzzy boundary nobody writes a test for.

**How to avoid:**
Store the child's date of birth. When logging or counting, compare each sick date against the 12th-birthday date. Decide and document the rule (entries on/after the 12th birthday are not eligible). Surface it in the UI: "eligible through 14 Jun 2026." Warn, don't silently block, since edge interpretations exist and the app "does not give legal advice."

**Warning signs:**
Child model has `age` or a boolean `eligible` instead of `dateOfBirth`; no test for a child turning 12 in the tracked year.

**Phase to address:** P2 (logging validation) + P3 (counting respects eligibility window).

---

### Pitfall 8: Stale app shell — users stuck on an old version forever

**What goes wrong:**
The service worker caches `index.html` / the JS bundle with a cache-first strategy and never updates it. After you deploy a new API contract, installed users keep running old client code against the new backend → silent failures, wrong quota math, "it works for me but not on her phone."

**Why it happens:**
Hand-rolled service workers, or `registerSW` without an update flow. The first deploy works; the upgrade path is never tested because there's only ever been one version in dev.

**How to avoid:**
Use a build-integrated PWA plugin (e.g. `vite-plugin-pwa` / Workbox) that generates a **revisioned precache manifest** so each deploy invalidates changed assets by content hash. Use `registerType: 'prompt'` and show a "New version available — reload" toast; or `autoUpdate` with `skipWaiting` + `clientsClaim` and a forced reload. Version the API and have the client send its version so the server can reject/prompt. Explicitly test: deploy v1, install, deploy v2, confirm the client updates.

**Warning signs:**
A checked-in `sw.js` you edit by hand; no content hashes in asset filenames; no update prompt in the UI; `Cache-Control: max-age` long on `index.html`.

**Phase to address:** P5 (PWA Shell) — include an upgrade-path test in the phase's success criteria.

---

### Pitfall 9: Treating IndexedDB / Cache as durable storage on iOS

**What goes wrong:**
Offline writes (a newly logged sick day) are queued only in IndexedDB. iOS Safari evicts script-writable storage after 7 days of non-use (installed PWAs are *mostly* exempt but still evictable under storage pressure or long disuse). The parent's entry vanishes before it ever reached the server.

**Why it happens:**
"Offline-first" is read as "local is the source of truth." The 7-day eviction is an iOS-specific behavior easy to miss on Android/desktop testing.

**How to avoid:**
Server is the source of truth; local storage is a **disposable cache + a short-lived outbound queue**. Sync queued writes to the server as soon as connectivity returns (on `online` event and on every app foreground — iOS has no Background Sync API). Show unsynced items with a distinct "not yet saved" badge and a persistent count so a user never closes the app assuming a pending write is safe. Request persistent storage (`navigator.storage.persist()`) but don't rely on it.

**Warning signs:**
No `lastSyncedAt`; no visible pending-writes indicator; sync only triggered by a manual pull-to-refresh; queue flushed on a timer rather than on reconnect/foreground.

**Phase to address:** P6 (Offline Sync) — and P5 sets expectations by keeping offline mode read-only first (matches the requirement "usable offline for viewing").

---

### Pitfall 10: Last-write-wins overwrites the other parent's edit

**What goes wrong:**
Both parents edit offline. Parent A marks an entry "Schein received"; Parent B, offline, edits the same entry's dates. Whichever syncs last replaces the whole record — one change silently lost. Or A deletes an entry while B edits it: the delete resurrects, or B's edit silently un-deletes.

**Why it happens:**
Whole-record LWW keyed on a client timestamp is the default optimistic-sync implementation. Client clocks drift. At two users it feels safe — until the one time it isn't, and there's no history to recover from.

**How to avoid:**
Given genuinely low concurrency, **entry-level LWW is acceptable** but harden it: server-assigned `updatedAt`/version (not client clock); reject stale writes (client must re-fetch and reapply); prefer **field-level** merge for the independent status flags (doctor's note, submission) so they can't clobber each other or the date fields. Use **soft-delete tombstones**, never hard delete, so delete-vs-edit resolves deterministically. Keep an append-only change log or at least `updatedAt` + `updatedBy` so a wrong overwrite is diagnosable.

**Warning signs:**
`UPDATE ... SET (all columns)` on sync; delete removes the row; conflict resolution uses `Date.now()` from the client; no version column.

**Phase to address:** P6 (Offline Sync). Data model in P1 must already include `version`/`updatedAt`/`deletedAt`.

---

### Pitfall 11: Duplicate entries from retried offline creates

**What goes wrong:**
Offline create → connectivity flaps → client retries → two identical sick-day rows → quota double-counts.

**Why it happens:**
POST without idempotency; the client can't tell "request lost" from "response lost."

**How to avoid:**
**Client-generated UUID** as the entry's primary key (or an explicit idempotency key). Server upserts on that key. Creating the same entry twice is then a no-op. Also add a soft validation for overlapping same-parent/same-child date ranges (see Pitfall 12).

**Warning signs:**
Server auto-increment IDs for entries; no unique constraint that a retry would trip; duplicates appearing after a subway ride.

**Phase to address:** P1 (UUID keys) + P6 (idempotent sync endpoint).

---

### Pitfall 12: Overlapping / double-logged sick days inflate the count

**What goes wrong:**
The same sick day is logged twice (once per parent forgot the other already did it; or two overlapping ranges for the same parent+child). Every logged day counts as one (per the simple model), so overlaps silently inflate "days used" and trigger false limit alerts — or, if dedup is too aggressive, hide a legitimate second illness.

**Why it happens:**
No uniqueness on the logical (parent, child, date) tuple; the "count every logged day" rule is taken to mean "never look for duplicates."

**How to avoid:**
Decide the rule explicitly: a given (parent, child, calendar date) is at most one counted day. On save, warn if the new entry overlaps an existing one for the same parent+child. When counting, dedupe dates within a parent+child+year (a `Set` of `YYYY-MM-DD`) rather than summing range lengths. Note: the *same date* for *different parents* or *different children* is fine and independent.

**Warning signs:**
Count computed as `sum(rangeLength)` instead of `size(distinctDates)`; no overlap check on save; alert fires at "16 days" with obvious duplicate entries visible.

**Phase to address:** P2 (overlap warning on save) + P3 (count distinct dates).

---

### Pitfall 13: The counting model diverges from the parents' real legal entitlement, unacknowledged

**What goes wrong:**
The legal entitlement is in **working days** (Arbeitstage). The app deliberately counts every logged calendar day as one. If a parent logs a range that includes a weekend (Thu–Mon = 5 counted days vs. 3 working days legally), the app over-counts against the real 15. Parents trust the number and stop taking days they are actually entitled to — the app causes the exact harm it exists to prevent.

**Why it happens:**
The simplification (a deliberate, reasonable scope decision) gets silently baked in with no user-facing acknowledgement. Users assume the tracker mirrors the law exactly.

**How to avoid:**
Keep the simple model, but be honest about it in the UI: a one-line note that "each logged day counts as one — weekends/holidays are not excluded, so this may be stricter than your legal entitlement" and "not legal advice." Encourage logging actual sick days rather than blindly logging wide ranges. Consider (cheap) defaulting new entries to a single day rather than a range. This is a UX/copy fix, not an engine change.

**Warning signs:**
No disclaimer anywhere; onboarding implies legal precision; range picker defaults to a week.

**Phase to address:** P4 (Overview & Alerts) copy + P2 entry form copy.

---

### Pitfall 14: iOS "add to home screen" has no prompt, and install resets auth

**What goes wrong:**
On iOS there is no `beforeinstallprompt`; users don't discover install and never get offline/notification capability. After they do install, the PWA runs in a **separate storage partition** from Safari, so they're logged out and must re-enter the shared credentials — confusing, and easy to blame on "the app broke."

**Why it happens:**
Testing install on Android (where the prompt is automatic) and assuming iOS behaves the same.

**How to avoid:**
Detect iOS Safari + not-standalone (`navigator.standalone` / `display-mode: standalone`) and show explicit instructions ("tap Share → Add to Home Screen"). Expect re-login after install; make login fast (long-lived session token, "keep me signed in" default given it's a deliberately shared account). Provide `apple-touch-icon`, `apple-mobile-web-app-capable`, splash screens, and a sensible status-bar style. Test the full iOS flow on a real device.

**Warning signs:**
Only an Android install button; no iOS instructions; QA never re-logged-in after installing; missing `apple-touch-icon`.

**Phase to address:** P5 (PWA Shell) + P1 (session longevity decision).

---

### Pitfall 15: Relying on push notifications for the threshold / paperwork alerts

**What goes wrong:**
The "approaching the 15-day limit," "approaching the per-parent cap," and "entry missing a doctor's note / not submitted" reminders are built as web-push. On iOS these only work after home-screen install, need a user-gesture permission grant, and are widely reported to silently unsubscribe, fail after device restart, and never wake the app for background computation. Parents miss the one alert the whole app exists to deliver.

**Why it happens:**
Push feels like the "right" way to do reminders. iOS 16.4+ technically supports it, so it gets treated as reliable.

**How to avoid:**
Make **in-app, computed-on-open** state the source of truth: every time the app loads, recompute quotas and paperwork gaps and show them prominently (banner / badge / colored counters). Push (and even that only where it works) is an optional nudge layered on top, never the only channel. If a real out-of-app reminder is needed later, a scheduled server-side email to the shared address is more reliable than web-push — but that's likely scope creep for two people who open the app when a kid is sick.

**Warning signs:**
Alert logic lives only in a push-sending backend job; no alert visible when you just open the app; acceptance criteria phrased as "sends a notification."

**Phase to address:** P4 (Alerts as in-app derived state) — keep P7 (Notifications) explicitly optional/deferred.

---

### Pitfall 16: Alerts don't re-evaluate after deletion, edit, or year rollover

**What goes wrong:**
"Approaching limit" fires at 13/15, then the parent deletes a mis-logged entry (now 11/15) but the warning sticks. Or the warning state is cached and never clears on 1 Jan when the new year starts at 0/15. Or it re-fires on every app open, becoming noise the users learn to ignore.

**Why it happens:**
Alert state is stored/persisted rather than derived; "dismissed" is conflated with "no longer applicable."

**How to avoid:**
Compute alert state purely from current entries + current date on every render (same derivation as the counts). If you add "dismiss," key the dismissal to the specific threshold+value+year so it re-arms when the situation changes. Test: cross threshold → alert; delete entry → alert clears; roll date to next year → alert resets.

**Warning signs:**
An `alerts` table with boolean `shown`; dismissal that hides the alert permanently; alert copy with a stale number.

**Phase to address:** P4 (Overview & Alerts).

---

### Pitfall 17: Single shared account handled as a normal user account (auth & recovery)

**What goes wrong:**
One credential is used from two phones. Common failures: (a) logging in on phone B invalidates phone A's session (single-session model); (b) no email stored → the "forgot password" flow is impossible and a lost password locks the household out permanently; (c) the shared password is weak because "it's just us," and this data is children's health-adjacent (GDPR Art. 9 special category); (d) session tokens never expire and can't be revoked if a phone is lost.

**Why it happens:**
Auth libraries assume one human per account with an email. The "it's just the two of us" framing suppresses security thinking.

**How to avoid:**
Support **multiple concurrent sessions / devices** on the one account (per-device refresh tokens, individually revocable). Decide a recovery story up front: store one recovery email, or generate a recovery code the parents save, or accept "no recovery — re-provision" as an explicit choice. Enforce a decent password; serve strictly over HTTPS/HSTS; rate-limit and lock-out on login. Add a "sign out all devices" action for a lost phone.

**Warning signs:**
Login on one device logs out the other; no recovery mechanism designed; no password strength rule; single non-expiring token.

**Phase to address:** P1 (Data Model & Shared Auth) — this is a foundational decision.

---

### Pitfall 18: Children's health data leaking to third parties / non-EU infra

**What goes wrong:**
Adding analytics, error tracking (Sentry with full request bodies), a CDN font, or a US-hosted database sends "child X was sick on these dates, doctor's note pending" to third parties. Even for household use, once it's on a hosted server the GDPR household exemption is shaky, and this is special-category data.

**Why it happens:**
Default project scaffolding pulls in Google Fonts, analytics, and a US SaaS DB. Nobody classifies the data as sensitive because it's "just sick days."

**How to avoid:**
Data minimization: store only what the features need (child name/DOB, parent label, dates, two status flags). EU-hosted database and backups. Self-host fonts. No analytics; if error tracking is used, scrub bodies and PII. Encryption at rest and in transit. A short privacy note even though it's a private app. Keep the dependency list tiny.

**Warning signs:**
`gtag`, `google-analytics`, third-party font `<link>`, a DB region outside the EU, error reports containing entry data.

**Phase to address:** P1 (infra/hosting choice) + ongoing review each phase that adds a dependency.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Store a stored `used_days` counter instead of deriving | Fast overview query | Drifts from truth on backfill/edit/delete; "reset" bugs; year-boundary bugs | Never — derivation is trivially cheap at this data volume |
| Hard-code 15 / 35 limits | Ship P3 a day sooner | Emergency deploy when the law changes (it has, almost yearly) | Only as a seed constant feeding a year-scoped config row |
| Whole-record last-write-wins on client timestamp | Simplest sync | Silent loss of the other parent's status-flag update; clock-skew bugs | MVP only if paired with visible `updatedBy`/`lastSyncedAt` and soft-delete |
| Range length = day count (`end - start + 1`) | One-liner | DST off-by-one; year-spanning misattribution; overlap double-count | Never — count distinct `YYYY-MM-DD` dates |
| Hard delete entries | Less schema | Delete-vs-edit sync conflicts; no audit; accidental loss unrecoverable | Never in an offline-sync app |
| Offline writes queued only in IndexedDB, flushed on a timer | Feels offline-first | iOS eviction loses unsynced entries; user thinks data is safe | Only with a visible pending-writes badge and flush-on-foreground |
| Single-session auth from an auth library default | Works in demo | Two parents fight over the session; lockout on lost password | Never — this app is defined by two devices, one account |
| Manual `sw.js` | Full control | Stale app shell after deploys; contract drift | Never — use a revisioned precache build plugin |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| iOS Safari (PWA host) | Assuming Android install/push/storage behavior | iOS: manual add-to-home-screen instructions, separate storage partition (re-login), no `beforeinstallprompt`, no Background Sync, 7-day storage eviction for non-installed use |
| Web Push (iOS 16.4+) | Using it as the primary alert channel | In-app derived alerts are the source of truth; push is best-effort, install-only, and known to silently unsubscribe |
| Service worker + hosting CDN | Long `max-age` on `index.html` + hand-rolled cache-first | Revisioned precache manifest; `index.html` network-first or no-cache; in-app update prompt |
| Hosted Postgres/SaaS DB | Picking the default US region | EU region + EU backups; special-category data under GDPR |
| Error tracking / analytics | Capturing request bodies containing sick-day data; adding GA "for free" | Omit analytics; scrub PII from any error reports; self-host fonts |
| Date/JSON serialization | Transporting sick dates as ISO datetimes | Date-only `"YYYY-MM-DD"` strings; DB `DATE` type; explicit TZ handling |

## Performance Traps

At two users and a few dozen entries per year, classic scale traps don't apply. The realistic ones:

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Recomputing all-time quotas on every render including years never viewed | Sluggish overview after a few years | Filter entries by the viewed year before deriving; index `(childId, date)` | Only noticeable after ~5+ years of data — but cheap to do right now |
| Exploding very wide backfill ranges into per-day rows in memory | Slow save if someone enters a nonsensical multi-year range | Validate max range length on entry (e.g. ≤ 60 days) and per-year eligibility | Bad input, not scale |
| Full re-sync of all entries on every app open | Extra data use on mobile; slow cold start | Sync by `updatedSince` cursor / per-entry version | Marginal at this size; still worth a cursor |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Weak shared password ("it's just us") | Exposure of children's health-adjacent data (GDPR Art. 9) | Enforce password strength; HTTPS/HSTS; login rate-limiting & lockout |
| Non-expiring, non-revocable session tokens | Lost phone = permanent access by finder | Per-device refresh tokens; "sign out all devices" action |
| No account recovery path with no email on file | Permanent household lockout on forgotten password | Decide up front: recovery email, saved recovery code, or explicit "no recovery" |
| Third-party scripts / non-EU infra | Sick-day data sent to trackers / outside EU | No analytics; EU hosting; self-hosted assets; minimal deps |
| Entry data in URLs / logs | Child illness dates in server logs, referrers | Keep identifiers opaque; scrub logs; POST bodies not query params |
| No authorization check beyond "logged in" | Any authenticated request can read/write any household's data if multi-tenant later | Scope every query to the account id even though there's one account today |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing only "days used" or only "days remaining" | Ambiguity about how close to the limit | Show both plus the limit: "8 used · 7 left of 15" |
| Silent over-counting vs. legal entitlement (weekends in ranges) | Parents forgo days they're entitled to | One-line disclaimer + "not legal advice"; default entry to a single day |
| No offline indicator / no "last synced" | User doesn't know if the other parent's latest entry is shown | Persistent offline banner + `last synced HH:MM`; pending-writes badge |
| Alert as a one-time toast | Missed if dismissed or app reopened | Persistent banner/badge derived from current state every load |
| Backfill hidden behind the same form as "log today" | Users can't tell if past-dated entries are allowed | Explicit "add a past sick day" affordance; allow any date in the current year |
| No indication a child has aged out | Parent logs ineligible days, trusts the count | Show "eligible through <12th birthday>"; warn on out-of-window dates |
| Per-parent cap (35) and per-child limit (15) shown as one number | Parent hits the 35 cap unexpectedly while under 15 on each child | Show both meters: per child AND per-parent total across children |

## "Looks Done But Isn't" Checklist

- [ ] **Quota count:** Works in August — set the device clock to 1 Jan and confirm counts reset to 0 and prior-year data is still viewable.
- [ ] **Year-spanning entry:** A 30 Dec → 2 Jan entry contributes the right number of days to *each* year.
- [ ] **DST:** Entries spanning 29 Mar 2026 and 25 Oct 2026 count correctly (no off-by-one).
- [ ] **Timezone:** Run the server/tests with a non-EU `TZ` — January entries don't shift to December.
- [ ] **Boundary math:** used = limit-1 / limit / limit+2 all render sensible "remaining" and "over" states.
- [ ] **Both limits:** A parent under 15 on every child but over 35 total triggers the per-parent cap alert.
- [ ] **Child aged out:** A child turning 12 mid-year stops being eligible on the right date.
- [ ] **Configurable limits:** Adding 2027 limits doesn't change the 2026 overview; no `15`/`35` literals in code.
- [ ] **PWA update:** Deploy v1 → install → deploy v2 → client actually updates (not stuck on v1).
- [ ] **iOS install:** Real iPhone — add to home screen works, and re-login after install is smooth.
- [ ] **Offline write safety:** Log a day in airplane mode, force-quit, reopen → entry still pending and then syncs; UI showed it as unsynced.
- [ ] **Two-device sync:** Add on phone A, appears on phone B; edit the same entry's status flags on both → neither change lost.
- [ ] **Duplicate/ retry:** Submitting the same offline create twice yields one entry.
- [ ] **Alert lifecycle:** Cross threshold → alert; delete entry → alert clears; next year → alert resets.
- [ ] **Recovery:** There is a documented, tested answer to "we forgot the shared password."
- [ ] **Data footprint:** No analytics, no third-party fonts, DB in the EU.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Dates stored as timestamps (Pitfall 2) | HIGH | Migration to `DATE`; re-derive from source strings if kept; audit every entry near year boundaries |
| Stored counters drifted (Pitfall 6) | MEDIUM | Drop counters, switch to derivation, one-time recompute; verify against manual counts |
| Hard-coded limits, law changed (Pitfall 5) | LOW if year-scoped config exists (data insert); HIGH if literals everywhere (code change + deploy under time pressure) | Introduce year-scoped limits table; backfill rows per year |
| Stale app shell in the field (Pitfall 8) | MEDIUM | Ship a SW that force-unregisters the old one and reloads; bump asset hashes; may need users to manually reinstall on iOS |
| Lost offline writes on iOS (Pitfall 9) | HIGH (unrecoverable) | Prevention only — reconstruct from user memory; add pending-writes visibility so it doesn't recur |
| LWW overwrote a parent's edit (Pitfall 10) | MEDIUM if `updatedBy`/history exists (restore from log); HIGH if not | Add change log now; communicate; manual re-entry |
| Household locked out, no recovery (Pitfall 17) | HIGH | Admin-side password reset if you have backend access; otherwise re-provision account and re-import data from DB |
| Duplicate entries inflated counts (Pitfall 11/12) | LOW | Dedupe by (parent, child, date); add UUID keys + overlap warning |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1 Year-spanning range misattributed | P3 | Test: 30 Dec → 2 Jan entry = 2 days each year |
| 2 Timestamps instead of dates | P1 | Schema uses `DATE`; test suite runs under non-EU `TZ` |
| 3 DST millisecond day-count | P3 | Tests for 29 Mar & 25 Oct 2026 ranges |
| 4 Off-by-one used vs. remaining | P3 + P4 | Single source-of-truth function; boundary test matrix |
| 5 Hard-coded / retroactively mutable limits | P1 + P3 | No numeric literals; year-scoped limits row; editing 2027 leaves 2026 untouched |
| 6 Reset job zeroes counters | P3 | No counter columns; counts derived; clock-forward test |
| 7 Child aging out mid-year | P2 + P3 | DOB stored; eligibility checked per sick date; birthday-year test |
| 8 Stale app shell | P5 | v1→v2 deploy/update test in phase success criteria |
| 9 IndexedDB treated as durable | P5 (read-only offline) + P6 | Airplane-mode write survives force-quit; pending badge visible |
| 10 LWW overwrites other parent | P1 (version cols) + P6 | Concurrent status-flag edits on two devices, nothing lost |
| 11 Duplicate offline creates | P1 (UUID keys) + P6 | Double-submit yields one entry |
| 12 Overlapping / double-logged days | P2 + P3 | Count = distinct dates; overlap warning on save |
| 13 Model diverges from legal entitlement | P2 + P4 | Disclaimer present; entry defaults to single day |
| 14 iOS install / auth reset | P5 + P1 | Real-device iOS install + re-login flow |
| 15 Push as primary alert channel | P4 | Alerts visible on plain app open with no notifications granted |
| 16 Alerts don't re-evaluate | P4 | Delete-clears-alert and year-reset tests |
| 17 Shared account auth & recovery | P1 | Two concurrent device sessions; documented recovery path; "sign out all devices" |
| 18 Health data leakage / non-EU infra | P1 + every dependency-adding phase | No analytics/3rd-party fonts; EU DB region |

## Scope-Creep Risks (the deliberately simple counting model)

The counting model is intentionally "every logged day = 1 day, calendar-year scoped." Temptations that will surface during build and should be resisted unless re-scoped explicitly:

| Creep | Why it's tempting | Why to resist now |
|-------|-------------------|-------------------|
| Working-day / weekend exclusion | Feels "more correct," matches the law | PROJECT explicitly chose calendar days; adds a calendar engine; handle via disclaimer (Pitfall 13) |
| Per-Bundesland public-holiday calendars | Natural extension of working-day math | Large data + maintenance burden for a rounding-error's worth of days |
| Half-day logging | Some employers allow it | User said not needed; doubles the counting model's cases |
| Day transfers between parents (with employer consent) | Real in §45 SGB V | Rare edge case; deferred in PROJECT; adds approval workflow |
| Multi-household / co-parents / extra caregivers | "What if grandma helps" | Breaks the single-shared-login simplification; per-user auth |
| Fairness / "whose turn" balancing | The data is right there | This is quota tracking, not load balancing — explicitly out of scope |
| Historical law tables back to 2020 | Completeness | Backfill is current-year only; only need the current year's limits |
| Full web-push notification infrastructure | "Real apps have notifications" | Unreliable on iOS; in-app alerts cover the need for two people (Pitfall 15) |
| Krankenkasse / employer HR integration | Automate the status flags | Manual flags are the chosen model; no public APIs anyway |
| CRDT / full offline collaborative sync | "Do sync properly" | Two users, low concurrency — entry-level LWW + tombstones + version checks is sufficient |

## Sources

- German Federal Ministry of Health (BMG) — FAQ Kinderkrankengeld; multiple German legal/HR summaries (TK, energie-BKK, GEW, fokus-sozialrecht) confirming 15 days/child/parent and 35/parent cap for 2024–2026, extended for 2026 by Bundeskabinett on 6 Aug 2025 (Pflegekompetenzgesetz); statutory baseline 10/25. [HIGH]
- iOS PWA storage: iOS/iPadOS 13.4 7-day script-writable storage eviction; ~50MB cache quota; home-screen apps largely exempt; separate storage partition after install. Apple Developer Forums thread 710157; magicbell.com, brainhub.eu, vinova.sg PWA-limitations guides; iTnews coverage of the 7-day policy. [HIGH]
- iOS Web Push (16.4+): install-only, user-gesture permission, reports of silent unsubscription and post-restart failure, no background execution, no Background Sync API. Apple Developer Forums threads 729982 / 728796 / 732594; mobiloud.com, edana.ch, magicbell.com. [HIGH / MEDIUM on the "how often it breaks" specifics]
- Offline-first sync: last-write-wins silent overwrite, field-level vs. whole-record merge, tombstones, idempotency keys, server-authoritative versioning, "don't lie to the user" sync-status UX. dev.to (crisiscoresystems), blog.openreplay.com local-first PWA architecture, medium.com offline-first architecture pieces. [MEDIUM — design guidance, stack-dependent]
- General Workbox / vite-plugin-pwa precache-revisioning and update-prompt practice for avoiding stale app shells. [HIGH — well-established tooling behavior]

---
*Pitfalls research for: offline-capable quota-tracking PWA (German Kinderkrankentage)*
*Researched: 2026-08-27*
