# Feature Research

**Domain:** German Kinderkrankentage (paid child-sick-days / Kinderkrankengeld) quota tracker — single-household, two-parent, shared-login PWA
**Researched:** 2026-08-27
**Confidence:** HIGH (German legal rules verified against BMG + KV/Krankenkasse sources with dates); MEDIUM (comparable-app feature landscape)

---

## German Kinderkrankentage Rules — Sourced Summary

This is the domain the app models. Numbers verified 2026-08-27.

### Day entitlements (statutory health insurance, §45 SGB V)

| Situation | Per parent, per child / year | Per-parent annual cap (all children) |
|-----------|------------------------------|--------------------------------------|
| **Two-parent, 2024 / 2025 / 2026** (temporary elevated rule) | **15 working days** | **35 working days** |
| **Single parent, 2024 / 2025 / 2026** | **30 working days** | **70 working days** |
| Permanent baseline (§45 SGB V, applies again from 2027 unless extended) | 10 working days (single: 20) | 25 working days (single: 50) |

- **Age:** child must be **under 12** ("das zwölfte Lebensjahr noch nicht vollendet"). No age limit for a disabled child who needs care.
- **Working days**, per **calendar year**, **no carry-over** of unused days. Resets annually.
- The per-parent cap only bites once a family has **3+ children** (2 children × 15 = 30 < 35). With 1–2 children the cap is never reached.
- Days **can be transferred** between parents with both employers' consent (§45 Abs. 4 SGB V) — real, but out of scope per PROJECT.md.
- Eligibility preconditions (not all modelled by the app): parent and child both in gesetzliche Krankenversicherung, parent has a Krankengeld entitlement, no other person in the household can care for the child, medical necessity.
- Benefit = **90% of lost net wages** (100% not relevant to a day tracker).

### Legislative history and dates (why limits must stay configurable)

| Date | Change |
|------|--------|
| COVID era (2020–2023) | Repeated temporary increases (up to 30/65 per parent in 2022–2023). |
| **15 Dec 2023** | *Pflegestudiumstärkungsgesetz* published in Bundesgesetzblatt. |
| **1 Jan 2024** | Effective: 15 days/child (single 30), cap 35 (single 70), initially for **2024–2025**. |
| 2025 | Extended to **2026** via *Gesetz zur Befugniserweiterung und Entbürokratisierung in der Pflege*. |
| **From 2027** | Reverts to permanent 10/25 (single 20/50) unless extended again. |

**Takeaway for the roadmap:** the "15 per child / 35 per parent" numbers are a *temporary political setting that has already changed several times and is scheduled to drop in 2027*. Configurable limits are not a nice-to-have, they are the single highest-risk correctness requirement.

### Doctor's note (Kinderkrankenschein / "Muster 21")

- To **claim Kinderkrankengeld**, the parent needs the **"Ärztliche Bescheinigung für den Bezug von Krankengeld bei Erkrankung eines Kindes"** = form **Muster 21**, issued by the child's doctor.
- Presented to the **employer on the first day** of absence; a copy goes to the **Krankenkasse** with the claim.
- **New Muster 21 mandatory since 1 July 2024** (DIN A5; doctor completes the top half, the caring parent completes the bottom half).
- **Telephone / video sick-note for the child**: permanently allowed since **Dec 2024** for patients already known to the practice, under 12, light illness. First certificate up to **5 calendar days**; extension needs an in-person exam; **no legal entitlement** — the doctor decides.
- **Filing:** claim submitted directly to the parent's Krankenkasse. Most funds now accept upload via app / online portal / post. Employer is informed separately (unpaid leave for those days).

### Which rule details matter for a tracker that deliberately keeps counting simple

| Rule detail | Matters? | Why / how to handle |
|-------------|----------|---------------------|
| 15 days per child per parent | **YES — core** | The primary counter. Must be configurable (default 15). |
| 35 per-parent overall cap | **YES — core** | Second counter. Configurable (default 35). Only visibly matters at 3+ children but must always be shown. |
| Single-parent 30 / 70 | **Partial** | Household is two parents → not the default case. Because limits are configurable, a user could set 30/70 manually; no dedicated "single parent" mode needed. |
| Under-12 eligibility | **YES** | Child ages out mid-year. App should flag/stop counting a child from their 12th birthday (PROJECT: "note when a child turns 12 and ages out"). Edge: disabled child = no age limit → allow an override flag. |
| "Working days" vs calendar days | **NO — deliberately dropped** | PROJECT: every logged day counts as 1. Accept the small legal imprecision; make it explicit in UI copy. |
| Public holidays / Bundesland | **NO — deliberately dropped** | Out of scope. |
| Calendar-year scope + no carry-over | **YES — core** | Annual reset; counts scoped to a year; backfill only within current year. |
| Day transfer between parents | **NO — deferred** | Out of scope; rare, needs employer consent. |
| Muster 21 requirement | **YES (as a status flag)** | Drives the "doctor's-note status" field + reminder. App tracks status only, does not generate or validate the form. |
| Telephone sick-note 5-day limit | **NO** | Informational at most; not worth modelling. |
| Krankenkasse submission | **YES (as a status flag)** | Drives "insurance-submission status" + reminder. Manual flag only — no integration. |
| 90% wage rate, benefit amount | **NO** | App tracks days, not money. |
| Eligibility preconditions (both GKV, no other carer, etc.) | **NO** | Assume the household has already confirmed eligibility. Out of scope. |

---

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Log a sick day: child, parent, start/end date | The core action; without it there is no app | LOW | Multi-day range expands to N individual day records (each counts 1). Decide storage: range vs per-day rows — per-day rows make counting, editing and the age-12 cutoff trivial. |
| Edit / delete a logged entry | Users mistype; backfill invites corrections | LOW | Standard CRUD. Soft-delete not needed for a 2-person app. |
| List / history view of logged days | Users need to see what's been recorded, filter by child/parent/year | LOW | Sort by date desc; filter by year (defaults to current). |
| Per-parent, per-child balance: used vs remaining | This is the Core Value — "how many do I have left" | LOW–MEDIUM | Simple subtraction against configurable limit. Show used, remaining, limit. |
| Combined household overview (all children × both parents) | Parents decide together who claims the next day | MEDIUM | Grid/matrix: rows = children, columns = parents, cells = used/limit; plus per-parent overall-cap row. |
| Enforce/display the 15-per-child-per-parent limit | Whole point is not exceeding entitlement | LOW | Display always; "enforce" = warn/block on save when over. Prefer warn-not-block (backfill and edge cases). |
| Per-parent overall cap (configurable, default 35) | Legal second ceiling | LOW | Second counter alongside per-child. |
| Configurable limits (per-child, per-parent, per-year) | German numbers change often and revert in 2027 | LOW–MEDIUM | Settings screen. Store limits **per calendar year** so history stays accurate after a rule change. This is the top correctness risk — see PITFALLS. |
| Annual reset / year scoping | Entitlement is per calendar year, no carry-over | MEDIUM | Counts filtered by year. On 1 Jan the new year starts empty; old years remain viewable. No destructive "reset" — just scope by year. |
| Backfill days from earlier in the current year | Greenfield launch mid-year; days already taken | LOW | Just means date picker allows past dates in current year. No special mode needed. |
| Doctor's-note (Kinderkrankenschein) status per entry | Needed to file the claim; parents chase paperwork | LOW | Enum: e.g. not needed / pending / received. Per sick episode, not per day (one Muster 21 covers the episode) — but PROJECT says per sick day; reconcile in requirements (recommend per-episode with day rows inheriting). |
| Insurance/employer submission status per entry | Claim must reach the Krankenkasse | LOW | Enum: not submitted / submitted / reimbursed (reimbursed optional). |
| Reminder: logged day has no doctor's note or is unsubmitted | Paperwork is the thing people forget | MEDIUM | Needs a rule engine + a surfacing mechanism (badge/list on home screen; optional push). |
| Alert near per-child limit | Avoid unknowingly exceeding | LOW–MEDIUM | Threshold (e.g. ≤3 remaining or ≥80%). Configurable threshold optional. |
| Alert near per-parent cap | Same, for the overall ceiling | LOW–MEDIUM | Same mechanism. |
| Manage children (add/edit, birthdate, age-out at 12) | Multi-child households; eligibility ends at 12 | MEDIUM | Birthdate drives the age-12 cutoff. Handle child turning 12 mid-year: days before the birthday still count, days on/after are flagged ineligible. |
| Two parents, one shared login, same data | PROJECT constraint; both use own phones | MEDIUM | Single account, server-side data, both devices sync. No per-user identity beyond a "which parent" selector on each entry. |
| Installable PWA, offline viewing | PROJECT constraint | MEDIUM | Manifest + service worker; cache last-synced data for read-only offline. Writes can require connectivity for v1. |
| Multi-device sync | Both phones must agree | MEDIUM | Server is source of truth; last-write-wins is acceptable for 2 trusted users. |

### Differentiators (Competitive Advantage)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Domain-specific model (Kinderkrankentage, not generic PTO) | Nothing off-the-shelf tracks exactly this: per-parent × per-child × dual paperwork status | — | This *is* the product. Generic PTO trackers can't express "15 per child per parent, 35 cap". |
| Dual paperwork tracking (note + submission) with reminders | Turns "did we ever send that to the Krankenkasse?" into a visible checklist | MEDIUM | The biggest day-to-day pain a spreadsheet doesn't solve well. |
| "Who should claim this day" support | Shows both parents' remaining balances side by side at the moment of decision | LOW | Just good presentation of data already there; high perceived value. |
| Year-scoped limit configuration | Rule changes (e.g. 2027 revert to 10/25) don't corrupt historical years | MEDIUM | Store `{year, perChildLimit, perParentCap}`. Differentiator vs hard-coded competitors and vs a spreadsheet. |
| Projection / "at this rate" hint | "You have 4 left; last year you used 11 by August" | MEDIUM | Nice, not essential. Needs ≥1 prior year of data to be useful — defer. |
| Age-12 countdown / aging-out notice | Flags when a child's eligibility ends this year | LOW | Cheap once birthdate is stored; genuinely useful reminder. |
| Export / summary for the Krankenkasse or own records | One tap to produce a per-child list of claimed days + statuses | LOW–MEDIUM | CSV or printable view. Helps at claim time and year-end. |
| Quick-log from home screen | Sick kid at 7am — log in two taps | LOW | Default to today, current household, remembered last child. PWA shortcut. |

### Anti-Features (Deliberately NOT Building)

The PROJECT.md "Out of Scope" list is authoritative. Reinforced here with rationale:

| Feature | Why Requested | Why Problematic Here | Instead |
|---------|---------------|---------------------|---------|
| Native iOS/Android app | "Real apps are native" | App Store overhead for a 2-person tool; no native capability needed | Polished PWA; Capacitor wrapper as later escape hatch |
| Working-day / weekend / public-holiday math | Legal precision ("the law says working days") | Per-Bundesland holiday calendars, weekend logic, huge complexity for marginal accuracy; user explicitly rejected it | Count every logged day as 1; state the simplification in UI copy |
| Automatic public-holiday exclusion by Bundesland | Same as above | 16 holiday calendars, yearly updates, moving holidays | Not modelled; user logs only real absence days |
| Separate accounts / per-user auth / co-parents across households | "Proper multi-user app" | Auth, invitations, permissions, data partitioning — all unnecessary for one household that shares a login | One shared login; a "which parent" field on each entry |
| Additional caregivers (grandparents, nanny) | They sometimes watch the sick kid | Only the two parents have a §45 entitlement; extra caregivers don't consume quota | Only two parents counted |
| Day transfers between parents (with employer consent) | It's real in German law | Rare edge case; needs employer-consent modelling; confuses the counters | Deferred; if needed, log the day under whichever parent actually took it |
| Half-day logging | Some employers allow it | Doubles the data model complexity; user doesn't need it | Whole days only |
| Integration with employer HR / Krankenkasse systems | "Auto-submit the claim" | No standard API across ~95 Krankenkassen; auth, liability, maintenance burden | Manual status flags (pending → submitted → reimbursed) |
| Fairness / "whose turn" balancing | Feels fair to split evenly | This is quota tracking, not load balancing; balancing invites arguments and scope creep | Show both balances; let parents decide |
| Legal advice / eligibility determination | "Tell me if I qualify" | Liability; eligibility depends on facts the app doesn't know (insurance type, other carers) | Track days only; disclaimer that the app is not legal advice |
| Money / benefit-amount calculation (90% net wage) | "How much will I get" | Needs salary data, tax class, employer top-ups; out of the app's purpose | Track days, not euros |
| Push-notification infrastructure for reminders (v1) | "Remind me on my phone" | Web Push setup, permissions, service-worker complexity, per-browser quirks | In-app badges / a "needs attention" list on the home screen; add Web Push later if validated |

---

## Feature Dependencies

```
Manage children (birthdate)
    └──requires──> nothing (foundational)
            └──enables──> Age-12 aging-out flag
            └──enables──> Log a sick day (need a child to pick)

Configurable year-scoped limits
    └──requires──> Year scoping
            └──enables──> Per-child balance
            └──enables──> Per-parent cap tracking
                    └──enables──> Combined overview
                            └──enables──> Near-limit alerts

Log a sick day
    └──requires──> Children, "which parent" selector
            └──enables──> Balances / counters
            └──enables──> Doctor's-note status  ──enables──> Paperwork reminders
            └──enables──> Submission status      ──enables──> Paperwork reminders
            └──enables──> Backfill (same feature, past dates)
            └──enables──> Export / summary

Shared login + server storage
    └──requires──> nothing (foundational)
            └──enables──> Multi-device sync
            └──enables──> PWA offline viewing (cache synced data)
```

### Dependency Notes

- **Everything counting-related requires year-scoped configurable limits first.** If limits are hard-coded now, the 2027 revert (or any interim change) forces a data migration. Build the `{year → limits}` table in the first data-model phase.
- **Paperwork reminders require both status fields and a surfacing mechanism.** The reminder *rules* are trivial; the *delivery* (home-screen "needs attention" list) is the real work. Do delivery in-app before considering push.
- **Age-12 flag requires child birthdates**, so capture birthdate in the "manage children" feature from day one even if the flag ships later.
- **Backfill is not a separate feature** — it is "log a sick day" with a date picker that permits past dates within the selected year. No dedicated import mode needed for a 2-person household.
- **Offline writing conflicts with simple sync.** For v1, allow offline *viewing* only; require connectivity to log. Offline write + conflict resolution is a v2 concern.

---

## MVP Definition

### Launch With (v1)

- [ ] Shared login + server-side data + multi-device sync — the household must see one truth
- [ ] Manage children (name, birthdate) — needed before anything can be logged
- [ ] Year-scoped configurable limits (default per-child 15, per-parent cap 35, year = calendar year) — correctness foundation; avoids 2027 rewrite
- [ ] Log a sick day (child, parent, start/end date; multi-day expands to day rows) — the core action; past dates allowed = backfill
- [ ] Edit / delete an entry — corrections are inevitable
- [ ] History list with year + child + parent filters
- [ ] Per-parent per-child balance (used / remaining / limit)
- [ ] Combined household overview (children × parents grid + per-parent cap)
- [ ] Doctor's-note status + submission status per entry
- [ ] "Needs attention" list on home screen: entries missing a note or not yet submitted; parents near a limit or the cap
- [ ] Near-limit and near-cap visual alerts
- [ ] Installable PWA with offline viewing of last-synced data
- [ ] Plain-language disclaimer: counts every logged day as 1, not legal advice

### Add After Validation (v1.x)

- [ ] Age-12 aging-out flag / countdown — trigger: a child in the household approaches 12, or user asks
- [ ] Export / printable per-child summary — trigger: first real Krankenkasse claim or year-end
- [ ] Configurable alert thresholds — trigger: default threshold feels wrong in use
- [ ] Web Push notifications for paperwork reminders — trigger: in-app "needs attention" list proves insufficient
- [ ] "Reimbursed" status (third paperwork state) — trigger: user wants to track money-received, not just sent

### Future Consideration (v2+)

- [ ] Projection / "at this rate" based on prior-year data — needs ≥1 full year of history first
- [ ] Offline logging with conflict resolution — only if parents frequently log with no signal
- [ ] Single-parent preset (30/70) — only if the app is ever shared beyond this household
- [ ] Day-transfer-between-parents modelling — only if this household actually hits the case
- [ ] Capacitor wrapper for App Store presence — only if native distribution is wanted

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Shared login + sync | HIGH | MEDIUM | P1 |
| Manage children (+ birthdate) | HIGH | LOW | P1 |
| Year-scoped configurable limits | HIGH | MEDIUM | P1 |
| Log a sick day (+ backfill) | HIGH | LOW | P1 |
| Edit / delete entry | HIGH | LOW | P1 |
| History list + filters | MEDIUM | LOW | P1 |
| Per-parent per-child balance | HIGH | LOW | P1 |
| Combined household overview | HIGH | MEDIUM | P1 |
| Doctor's-note + submission status | HIGH | LOW | P1 |
| "Needs attention" list (in-app reminders) | HIGH | MEDIUM | P1 |
| Near-limit / near-cap alerts | HIGH | LOW | P1 |
| PWA install + offline viewing | MEDIUM | MEDIUM | P1 |
| Age-12 aging-out flag | MEDIUM | LOW | P2 |
| Export / printable summary | MEDIUM | LOW–MEDIUM | P2 |
| Configurable alert thresholds | LOW | LOW | P2 |
| Web Push reminders | MEDIUM | MEDIUM | P2 |
| "Reimbursed" status | LOW | LOW | P2 |
| Projection / trend | MEDIUM | MEDIUM | P3 |
| Offline logging + conflict resolution | LOW | HIGH | P3 |
| Day-transfer modelling | LOW | MEDIUM | P3 |

---

## Competitor / Comparable Feature Analysis

No product tracks German Kinderkrankentage specifically; the household relies on memory or a spreadsheet today. Closest analogues:

| Feature | Generic PTO tracker (Vacation Tracker, Day Off) | Spreadsheet | CareShift approach |
|---------|-----------------------------------------------|-------------|--------------------|
| Balance / remaining | Real-time per-person dashboard | Manual formula | Per-parent × per-child, plus per-parent cap |
| Configurable limits | Per leave-type accrual rules | Hard-coded cells | Year-scoped `{year → limits}` so rule changes don't corrupt history |
| Annual reset | Automatic reset date, carryover caps | New sheet/tab each year | Year scoping, no carryover, old years viewable |
| Near-limit alerts | Manager notifications, configurable schedules | None | In-app "needs attention" + visual thresholds |
| Paperwork tracking | Not a concept | Extra columns, easily forgotten | First-class dual status + reminders (the key differentiator) |
| Multi-user | Full auth, roles, approval workflow | Shared file link | One shared login, "which parent" field — no auth complexity |
| Calendar view | Shared team calendar | Manual | Not required for v1; history list suffices |
| Export | Reports / CSV | Native | P2 printable per-child summary |

---

## Sources

- BMG (Bundesministerium für Gesundheit) — FAQ Kinderkrankengeld: https://www.bundesgesundheitsministerium.de/themen/praevention/kindergesundheit/faq-kinderkrankengeld — 15 days/child (single 30), cap 35 (single 70), for 2024–2026; child under 12; 90% net wage; claim filed with Krankenkasse. (accessed 2026-08-27)
- Die Techniker (TK) — "Was gilt 2026 für das Kinderkrankengeld und die Kindkrank-AU?": https://www.tk.de/firmenkunden/fachthemen/versicherung-fachthema/kinderkrankengeld-2025-und-2026-2160374 (accessed 2026-08-27)
- fokus-sozialrecht.de — "Anspruchsdauer für Kinderkrankengeld 2026" — permanent §45 baseline 10/25 (single 20/50), elevated 15/35 (single 30/70) befristet bis 31 Dec 2026: https://www.fokus-sozialrecht.de/anspruchsdauer-fur-kinderkrankengeld-2026 (accessed 2026-08-27)
- Haufe — "Neuregelung beim Kinderkrankengeld ab 2024" / "Kinderkrankengeld beantragen" — Pflegestudiumstärkungsgesetz, BGBl 15 Dec 2023, effective 1 Jan 2024; Muster 21 on first day, copy to Krankenkasse: https://www.haufe.de/sozialwesen/leistungen-sozialversicherung/neue-regelung-zum-kinderkrankengeld_242_607064.html , https://www.haufe.de/sozialwesen/leistungen-sozialversicherung/kinderkrankengeld-beantragen_242_621892.html (accessed 2026-08-27)
- KV Baden-Württemberg — "Kinderkrankengeld: Ab Juli gilt ein neues Formular (Muster 21)" — new Muster 21 mandatory 1 July 2024: https://www.kvbawue.de/kvbw/aktuelles/news-artikel/kinderkrankengeld-ab-juli-gilt-ein-neues-formular-muster-21 (accessed 2026-08-27)
- IKK classic / TK — telephone Kinderkrankschreibung permanently allowed since Dec 2024, first certificate up to 5 calendar days, no legal entitlement: https://www.ikk-classic.de/gesund-machen/betrieb-aktuell/telefonische-kinderkrankschreibung , https://www.tk.de/firmenkunden/service/fachthemen/versicherung-fachthema/kindkrank-per-telefon-dauerhaft-eingefuehrt-2178452 (accessed 2026-08-27)
- energie-BKK — "Kinderkrankengeld: Maximalanspruch für 2026 steht fest": https://www.energie-bkk.de/news/kinderkrankengeld-maximalanspruch-fuer-2026-steht-fest/ (accessed 2026-08-27)
- gegen-hartz.de — "Alleinerziehende bekommen 30 statt 15 Kinderkrankentage, befristet bis Ende 2026": https://www.gegen-hartz.de/news/krankengeld-alleinerziehende-bekommen-30-statt-15-kinderkrankentage-befristet-bis-ende-2026 (accessed 2026-08-27)
- People Managing People — "10 Best Leave Management Software of 2026"; Vacation Tracker; Day Off — comparable PTO-tracker feature set: https://peoplemanagingpeople.com/tools/best-leave-management-software/ , https://www.vacationtracker.com/ , https://day-off.app/ (accessed 2026-08-27)

---
*Feature research for: German Kinderkrankentage household quota tracker*
*Researched: 2026-08-27*
