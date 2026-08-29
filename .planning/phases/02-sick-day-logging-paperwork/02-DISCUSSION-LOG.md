# Phase 2: Sick-Day Logging & Paperwork - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-08-29
**Phase:** 2-Sick-Day Logging & Paperwork
**Areas discussed:** Entry form & quick-log, History list & navigation, Detail vs. edit & inline status, Overlap/cross-year/delete UX

---

## Entry form & quick-log

| Option | Description | Selected |
|--------|-------------|----------|
| Full-screen route (/log) | Dedicated route the nav and quick-log push to; back returns to origin | ✓ |
| Inline panel | Expands in place like ChildForm on the Children screen | |
| Bottom sheet / modal | Slides up over the current screen | |

| Option | Description | Selected |
|--------|-------------|----------|
| Button → Save | 'Log sick day' on Overview → Save on a pre-filled form (today, last-used child); lands on the edit view | ✓ |
| Button → pick child → auto-save | Open child chooser, pick, save immediately | |
| Long-press / other | Something else | |

| Option | Description | Selected |
|--------|-------------|----------|
| Last-used parent | Remember the previous entry's parent, per device | ✓ |
| Always ask | Leave parent unset, require picking (makes it three taps) | |
| Fixed default parent | Always pre-select the same parent | |

| Option | Description | Selected |
|--------|-------------|----------|
| Segmented control | Two side-by-side buttons with parent display names | ✓ |
| Dropdown / select | Native select | |
| Radio list | Two stacked radio rows | |

| Option | Description | Selected |
|--------|-------------|----------|
| Chip row (wraps) | One tappable chip per active child | ✓ |
| Native select | Dropdown | |
| List rows | Stacked selectable rows reusing ListRow | |

| Option | Description | Selected |
|--------|-------------|----------|
| Native date inputs | Two `<input type="date">` fields; single-day = end empty/mirrors start | ✓ |
| One date + optional range toggle | Single field, 'Add end date' reveals the second | |
| Custom calendar component | Hand-built range picker | |

| Option | Description | Selected |
|--------|-------------|----------|
| Current calendar year only | New entries bounded Jan 1–Dec 31 of current year; past-year episodes still editable | ✓ |
| Any date | Allow backfilling into prior years | |

| Option | Description | Selected |
|--------|-------------|----------|
| Only afterward (defaults on create) | Create form is child+parent+dates+comment; defaults note=pending, submission=not submitted | ✓ |
| Collapsed section on create | Status fields under a 'Paperwork' expander | |
| Always visible on create | All fields shown at once | |

**User's choice:** All recommended options.
**Notes:** Quick-log lands on `/log` in edit mode after save so details can be adjusted in one continuous flow. `note_status` defaults to `pending` because most episodes need a Kinderkrankenschein and it feeds the Phase 3 "needs attention" list.

---

## History list & navigation

| Option | Description | Selected |
|--------|-------------|----------|
| New 4th bottom-nav item | Overview · History · Children · Settings | ✓ |
| Sub-screen off Overview | 'View all sick days' link from Overview | |
| Tab on Overview | Overview and History as tabs within the home route | |

| Option | Description | Selected |
|--------|-------------|----------|
| Child+dates primary, parent+days secondary, badges trailing | Glanceable, reuses ListRow | ✓ |
| Minimal: child + date range only | Tap through for everything else | |
| Verbose: every field on the row | Dense and tall on a phone | |

| Option | Description | Selected |
|--------|-------------|----------|
| Flat, newest episode first | start_date descending, id tiebreaker | ✓ |
| Grouped by month | Month subheadings | |

| Option | Description | Selected |
|--------|-------------|----------|
| Always-visible row of selects | child / parent / year at top of list; default current year, all, all | ✓ |
| Filter chips that open menus | Row of chips each opening a small menu | |
| Filter sheet behind a button | Single 'Filter' button opens a sheet | |

**User's choice:** All recommended options.
**Notes:** Year control range spans years that have episodes plus the current year.

---

## Detail vs. edit & inline status

| Option | Description | Selected |
|--------|-------------|----------|
| Straight to the edit form | Reuses /log in edit mode, all fields editable incl. status; the form IS the detail view | ✓ |
| Read-only detail, then Edit button | Separate detail screen | |

| Option | Description | Selected |
|--------|-------------|----------|
| Tap opens a small sheet with both status groups | Bottom sheet: 'Doctor's note' + 'Submission', radio rows | ✓ |
| Tap a badge to cycle it | Advance through states on tap | |
| Per-badge dropdown menu | Each badge opens its own menu | |

| Option | Description | Selected |
|--------|-------------|----------|
| On the edit form, confirm dialog | Separated destructive action → Dialog component | ✓ |
| Swipe-to-delete on the list row | Swipe reveals Delete | |
| Both | Edit-form action plus swipe | |

| Option | Description | Selected |
|--------|-------------|----------|
| Include, optional | Small optional 'Note (optional)' textarea (the comment column) | ✓ |
| Column now, no UI yet | DB column but no form field | |
| Omit entirely | No comment concept in Phase 2 | |

**User's choice:** All recommended options.
**Notes:** The inline-status bottom sheet is the one genuinely new component; Dialog is the closest analog.

---

## Overlap, cross-year & delete UX

| Option | Description | Selected |
|--------|-------------|----------|
| Confirm dialog on save | Dialog naming child, dates, parent → 'Save anyway' / 'Go back' | ✓ |
| Inline warning + proceed | Non-blocking banner, Save stays enabled | |

| Option | Description | Selected |
|--------|-------------|----------|
| Same child, any parent | Warn if any existing episode for that child shares a day; names the clashing parent | ✓ |
| Same child AND same parent | Only warn for the same parent's overlapping episode | |

| Option | Description | Selected |
|--------|-------------|----------|
| Inline form validation error | Error under the date fields, Save blocked | ✓ |
| Confirm-style dialog | Modal explaining the split | |

| Option | Description | Selected |
|--------|-------------|----------|
| Hard delete | Row removed; confirm dialog is the safety net; online-only v1 | ✓ |
| Soft-delete (deleted_at tombstone) | Recoverable, groundwork for offline sync, at the cost of filtering every query | |

**User's choice:** All recommended options.
**Notes:** Overlap check runs on both create and edit, client-side against the loaded entries list. Hard delete accepted as one-way; tombstones deferred with the rest of v2 offline-sync work.

---

## Claude's Discretion

- Whether `entries` carries stored `day_count` / `year` helper columns (if so, server-computed on write).
- Exact `Entry` DTO / `mapEntryRecord` shape; `src/schemas/entry.ts` create+patch schemas.
- Date-range formatting + distinct-date day-count helper location in `src/lib/`.
- History filter controls: native `<select>` vs. segmented; the year-picker widget.
- The status-sheet component's API and mount point.
- Status-badge color tokens (deferred to the Phase 2 UI-phase).
- Entry/overlap/cross-year test-fixture scope; `TZ=America/Los_Angeles` date-helper run expected from the start.

## Deferred Ideas

- Soft-delete tombstones for episodes → v2 offline-sync (OFF-01/02, PITFALLS 10).
- Backfilling into prior calendar years.
- Stored `updated_by` / change log.
- Month grouping / infinite scroll on history.
- Status-badge palette tokens → Phase 2 UI-phase.
- True SQLite generated columns for `day_count` / `year`.
- Swipe-to-delete on history rows.
