# Phase 3: Quota Overview, Limits & Alerts - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-09-08
**Phase:** 3-Quota Overview, Limits & Alerts
**Areas discussed:** Grid layout, Near-limit threshold, Limits config UI, Year switching & alert scope, Over-limit cell rendering, New-year limits inheritance, Needs-attention list placement, Year switcher placement

---

## Grid layout (QUOTA-03 on a ~375px phone)

| Option | Description | Selected |
|--------|-------------|----------|
| Card per child | One card per child; the two parents side by side inside; overall-cap as a separate summary card | ✓ |
| True table | Child rows × two parent columns, bottom Total row for the cap | |
| Parent-primary | Segment between the two parents; each shows that parent's per-child list + cap meter | |

**User's choice:** Card per child
**Notes:** Scales to any child count, most phone-native; keeps both parents' numbers for a child visible together (the "who claims this one" decision).

---

## Near-limit alert threshold (ALERT-01/02; not user-configurable in v1)

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed 3 / 5 days | per-child limit warns at ≤3 remaining; per-parent cap warns at ≤5 remaining | ✓ |
| Fixed 3 / 3 days | same ≤3 threshold for both meters | |
| Percentage (20%) | ≤20% of that year's limit remaining; scales if the law reverts to 10/25 in 2027 | |

**User's choice:** Fixed 3 / 5 days
**Notes:** Absolute and predictable; the cap (larger, slower-moving number) gets the wider warning window. "over" is a distinct state from "near".

---

## Limits configuration UI (CONF-01..04)

| Option | Description | Selected |
|--------|-------------|----------|
| In Settings screen | Existing Settings route gains a "Yearly limits" section (year picker + two numbers + not-legal-advice note) | ✓ |
| Settings + parent names | Same, plus rename the two parent display names | ✓ (both selected) |
| Dedicated screen | Standalone "Limits" screen reached from the overview | |

**User's choice:** In Settings screen — and the follow-up round confirmed parent-name rename rides along in the same section
**Notes:** No new nav item, no new route. Parent rename makes the grid readable with real names instead of the Phase 1 placeholders; propagates for free through `useParents`.

---

## Year switching & alert scope (QUOTA-05)

| Option | Description | Selected |
|--------|-------------|----------|
| Follow viewed year | Grid, near-limit flags, and needs-attention list all reflect the selected year | ✓ |
| Alerts always current | Grid follows the selected year; flags + needs-attention always show the current year | |
| You decide | Planner picks for simplest derivation | |

**User's choice:** Follow viewed year
**Notes:** Same pure `usedDays` call with a different year argument; the whole screen is "about" one year. Past-year alerts are naturally empty/stale.

---

## Over-limit cell rendering (QUOTA-07 backfill case)

| Option | Description | Selected |
|--------|-------------|----------|
| used/limit + over badge | Cell always shows used/limit; at/over gets a distinct treatment + "+N over" label; no standalone remaining on the grid | ✓ |
| used/limit + remaining line | Cell shows used/limit plus a small "N left" / "N over" line | |
| You decide | Planner picks the treatment against the UI-SPEC | |

**User's choice:** used/limit + over badge
**Notes:** used/limit is the single primary figure throughout; near / at-limit / over are three distinct treatments; remaining never renders negative.

---

## New-year limits inheritance (CONF-03)

| Option | Description | Selected |
|--------|-------------|----------|
| Lazy — fall back, no row | Unconfigured year computes against the latest prior year's numbers + a subtle note; a row is written only on save in Settings | ✓ |
| Auto-create on first view | First view of a new year writes a row copying the prior year's numbers | |
| You decide | Planner chooses against write semantics and the two-device race | |

**User's choice:** Lazy — fall back, no row
**Notes:** Keeps "editing one year never touches another" trivially true; avoids a two-device write race on first view; no data written as a side effect of viewing.

---

## Needs-attention list placement (ALERT-03)

| Option | Description | Selected |
|--------|-------------|----------|
| Section on Overview | Below the grid; lists the viewed year's flagged episodes; a row opens `/log` edit | ✓ |
| Badge + own screen | Overview shows a count badge; the list is a separate screen | |
| Reuse History filter | Add a "needs paperwork" filter to History; Overview links into it | |

**User's choice:** Section on Overview
**Notes:** Quota gaps and paperwork gaps on one screen; rows link into `/log?id=…` (same landing as a History row). Purely derived, no resolved/dismissed flag.

---

## Year switcher placement (QUOTA-05)

| Option | Description | Selected |
|--------|-------------|----------|
| Top of Overview, current default | Compact control at the top; defaults to today's year; range = years with episodes ∪ years with a config ∪ current, descending | ✓ |
| Same, but dropdown | Same rules, native `<select>` instead of prev/next arrows | |
| You decide | Planner/UI-phase picks the widget | |

**User's choice:** Top of Overview, current default
**Notes:** Widget (arrows vs. `<select>`) left to the UI-phase; the default and the union-range rule are fixed. Mirrored in Settings › Yearly limits.

---

## Claude's Discretion

- Extract vs. refactor the Phase 2 distinct-date day-count helper into the shared engine.
- View-model field names and `src/lib/` module layout (a `quota/` folder vs. flat files).
- Named home for the `3` / `5` threshold constants; whether `noLimitLiterals.test.ts` needs a scoped allowance.
- Year switcher / Settings year-picker widget choice.
- Ordering of the over-limit save dialog vs. the existing overlap dialog in `/log`.
- Sort order of "Needs attention" rows.
- `upsertYearConfig` shape (findFirst-then-update vs. idempotent create with duplicate-year recovery).
- Test-fixture scope beyond the ROADMAP's non-negotiable set (that set is the floor).

## Deferred Ideas

- User-configurable alert thresholds (ALERT-05 — v2).
- Single-parent limits (30/70) and a `singleParent` flag on `year_configs`.
- Age-12 eligibility (AGE-01..03 — v2).
- "At this rate" projection from prior-year usage (INS-01 — v2).
- Dismissible alerts keyed to threshold+value+year.
- Auto-creating a `year_configs` row on first view of a new year (rejected — write race).
- Export / year summary (Phase 4 — EXP-01/02).
