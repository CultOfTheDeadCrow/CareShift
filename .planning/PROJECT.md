# CareShift

## What This Is

CareShift is an installable web app (PWA) for two parents sharing one household to
track their German *Kinderkrankentage* — the paid days off work each parent may take
per child per year to care for a sick child. Parents log each sick day (child, which
parent, dates, doctor's-note status, insurance-submission status) under one shared
login and see, at a glance, how many days each parent has used and has left per child.

## Core Value

At any moment, each parent can see how many Kinderkrankentage they have left — per
child and against their overall per-parent cap — so they never unknowingly exceed the
entitlement and can decide which parent claims a given sick day.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Two parents share a single login and see the same data
- [ ] Log a sick day: child, which parent, start/end date
- [ ] Track doctor's-note (Kinderkrankenschein) status per sick day
- [ ] Track insurance/employer submission status per sick day
- [ ] Combined overview screen: per child, per parent, days used vs. remaining
- [ ] Each logged day counts as one day (no working-day or holiday calculation)
- [ ] Enforce/display the 15-days-per-child-per-parent limit
- [ ] Track a configurable per-parent overall cap across all children (default 35)
- [ ] Alert when a parent approaches the 15-day limit for a child
- [ ] Alert when a parent approaches the per-parent overall cap
- [ ] Reminder when a logged sick day has no doctor's note or is not yet submitted
- [ ] Backfill sick days already taken earlier in the current year
- [ ] Annual reset — counts are scoped to a calendar year
- [ ] Manage children (add/edit; note when a child turns 12 and ages out)
- [ ] Installable on a phone home screen and usable offline for viewing

### Out of Scope

- Native iOS/Android app — a polished PWA is enough for a two-person household;
  Capacitor remains an escape hatch if App Store presence is wanted later
- Working-day / weekend / public-holiday math — user chose to count every logged day
- Automatic public-holiday exclusion by Bundesland — not worth the complexity now
- Separate accounts / per-user auth / co-parents across two households — single
  shared login only
- Additional caregivers (grandparents, nanny) — only the two parents are counted
- Day transfers between parents (with employer consent) — real in German law but a
  rare edge case; defer
- Half-day logging — user did not need it
- Integration with employer HR or Krankenkasse systems — manual status flags only
- Fairness/"whose turn" balancing — this is quota tracking, not load balancing

## Context

- **Domain:** German *Kinderkrankentage* (§45 SGB V). Each parent is generally
  entitled to 15 working days off per child per year (as of the 2024 change, up from
  10), capped per parent at 35 days across all children; single parents get 30 per
  child / 70 total. Eligibility applies while the child is under 12. The day count and
  cap have changed repeatedly in recent years (COVID-era temporary increases), so
  these numbers must be easy to configure rather than hard-coded.
- A paid claim normally requires a doctor's certificate (Kinderkrankenschein) and is
  filed with the Krankenkasse / employer — hence the two status flags per entry.
- **Users:** the two parents in one household. They are fine sharing one login. Both
  may use their own phones, so data lives server-side and syncs.
- **Prior work:** none — greenfield.

## Constraints

- **Platform**: Installable PWA (works on any phone, no app store) — user preference;
  build with a SPA framework and a clean API layer so a Capacitor wrapper stays cheap
  if wanted later.
- **Data**: Shared server-side data behind one account so both phones stay in sync.
- **Scope**: Single household, two parents — no multi-tenant or per-user auth needs
  beyond one shared login.
- **Legal numbers**: Day limits and per-parent cap must be configurable (law changes
  often); the app does not give legal advice.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| PWA, not native | Two-person quota tracker doesn't need App Store; Capacitor is a later escape hatch | — Pending |
| One shared login, no per-user auth | Both parents are fine sharing; removes all account-management complexity | — Pending |
| Count every logged day as one (no working-day math) | User explicitly chose simplicity over legal precision | — Pending |
| Ignore public holidays | Not worth per-Bundesland complexity for this household | — Pending |
| Configurable limits (15/child, 35/parent) | German rules change frequently | — Pending |
| Track doctor's-note + submission status per entry | Needed to chase paperwork and file claims correctly | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-08-27 after initialization*
