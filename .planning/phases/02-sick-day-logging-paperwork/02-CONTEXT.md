# Phase 2: Sick-Day Logging & Paperwork - Context

**Gathered:** 2026-08-29
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 2 turns the shared account into a real sick-day journal: either parent can
record, correct and review every sick-day episode, along with where its doctor's
note and insurance submission stand. It captures clean, well-formed data —
**Phase 3 does the counting**, the quota grid, limits UI and alerts.

**In scope:**
- New `entries` collection (PocketBase migration) — one row per sick-day episode:
  `child`, `parent`, `start_date`, `end_date`, `note_status`, `submission_status`,
  `comment`, server `created` / `updated`. All five collection rules assigned
  explicitly (authenticated-only), matching the Phase 1 migration convention.
- `src/api/entries.ts` + `src/hooks/useEntries.ts` — additive only, no refactor of
  the Phase 1 `api/` seam.
- A `/log` full-screen route: create a new episode, and edit every field of an
  existing one (LOG-01, LOG-02, LOG-04, LOG-06).
- Quick-log (LOG-10): a two-tap path from the Overview screen.
- Cross-year rejection at save (LOG-05) and same-child overlap warning that still
  allows the save (LOG-09).
- Hard delete of an episode behind a confirm dialog (LOG-07).
- A new History screen (4th bottom-nav item): newest-first episode list, filters
  by child / parent / year (LOG-08).
- Doctor's-note status (not needed / pending / received) and submission status
  (not submitted / submitted / reimbursed) — set/changed from the edit form and
  inline from a history row (DOC-01, DOC-02, DOC-03).
- The "every calendar day counts as one / stricter than legal entitlement / not
  legal advice" disclaimer on the entry form; single-day default (PITFALLS 13).

**Out of scope (later phases):**
- Quota counting, `usedDays()`, the children x parents overview grid, near-limit
  and over-cap warnings, the "needs attention" list, year-config editing UI
  (Phase 3 — QUOTA-*, CONF-*, ALERT-*).
- Any change to the Overview screen beyond adding the quick-log entry point (it
  stays a placeholder until Phase 3).
- Service worker, offline viewing, offline-disabled controls, install, update flow
  (Phase 4 — PWA-*).
- Year summary / export (Phase 4 — EXP-*).
- Age-12 eligibility logic (v2 — AGE-*).
- Offline writes, mutation queue, sync-conflict resolution, soft-delete tombstones
  for sync (v2 — OFF-*).
- Backfilling episodes into a **prior** calendar year (new entries are current-year
  only; past-year episodes remain editable).

</domain>

<decisions>
## Implementation Decisions

### Data model & API seam

- **D-01:** The `entries` collection is created as a PocketBase migration
  (`pb_migrations/*.js`), following the exact pattern of
  `1756400100_create_children.js`: explicit `listRule` / `viewRule` / `createRule`
  / `updateRule` all set to `@request.auth.id != ""`, and `deleteRule` **granted**
  (`@request.auth.id != ""`) because episodes are hard-deleted from the app
  (contrast children, where delete is withheld). `src/guards/migrationRules.test.ts`
  requires every rule be assigned explicitly.
  — **Reversibility:** one-way — once episodes exist, changing column types or the
  parent/child reference shape is a data migration near year boundaries (PITFALLS 2).
- **D-02:** Column shapes: `start_date` / `end_date` are `"YYYY-MM-DD"` strings
  validated by the shared `ymd` zod schema (`src/schemas/date.ts`), same pattern as
  `children.birth_date` (D-11 from Phase 1). `note_status` and `submission_status`
  are text fields constrained to their three enum values each. `comment` is
  optional text. `child` and `parent` reference the existing `children` / `parents`
  collections by id.
  — **Reversibility:** one-way — see D-01.
- **D-03:** Status enum values are fixed by the roadmap success criteria and not
  open for reinterpretation: note = `not_needed` / `pending` / `received`;
  submission = `not_submitted` / `submitted` / `reimbursed`. Stored as text from
  day one (never booleans) so a future 4th state is not a migration.
- **D-04:** `src/api/entries.ts` is the only new API module and the only place the
  PocketBase SDK is touched for entries (D-04 from Phase 1). It exposes plain async
  functions — `listEntries(filter)`, `createEntry(dto)`, `updateEntry(id, patch)`,
  `deleteEntry(id)` — mapping raw records to an app-owned `Entry` DTO via a new
  `mapEntryRecord` in `src/api/map.ts`. `src/hooks/useEntries.ts` is a thin
  TanStack Query wrapper (list query + mutations that invalidate on success),
  mirroring `useChildren.ts`. Screens import only the hook module.
- **D-05:** New episodes get a client-generated 15-char record id from
  `src/api/ids.ts` passed explicitly on create, so a retried create trips the
  uniqueness constraint and is recovered with a read — identical to `createChild`
  (D-12 from Phase 1). This is the idempotency guarantee (PITFALLS 11).
- **D-06:** No stored `day_count` or `year` column is required by this phase, but
  the planner/researcher may add them as PocketBase does not support SQLite
  generated columns cleanly — **if added, they are derived-and-written by
  `src/api/entries.ts` on every write, never trusted from the client**, and the
  Phase 3 counting engine still counts distinct `YYYY-MM-DD` dates, not
  `day_count` sums (PITFALLS 12, ARCHITECTURE "counts computed on read"). Storing
  them is a query convenience only.
  — **Reversibility:** reversible — additive columns.

### Entry form (`/log` route)

- **D-07:** The entry/edit form is a **dedicated full-screen route** (`/log`), which
  both the bottom nav's create action and quick-log push to; the browser back
  affordance returns to the origin screen. Not an inline panel (too cramped for
  child + parent + two dates + disclaimer) and not a bottom sheet.
- **D-08:** Child is chosen with a **wrapping chip row** — one chip per active
  child, selected chip filled, consistent with the parent segmented control. Parent
  is chosen with a **segmented control** of the two seeded parent display names
  (there are always exactly two — D-15 from Phase 1).
- **D-09:** Dates use **two native `<input type="date">` fields**. Native returns
  `"YYYY-MM-DD"` directly (matches D-02), gives each phone its OS picker, adds zero
  dependencies. A single-day episode is entered by leaving end empty (it mirrors
  start on save) — reinforces the single-day default (PITFALLS 13).
- **D-10:** For a **new** episode the date is bounded to the **current calendar
  year** (Jan 1 – Dec 31, `todayYmd()`-derived). LOG-04 backfill is "earlier in the
  current year". Editing an existing episode from a past year still works. Keeps
  year scoping a plain `WHERE year = ?` for Phase 3.
  — **Reversibility:** reversible — a form-level bound, not a schema constraint.
- **D-11:** The create form shows only child + parent + start/end date + an
  optional **"Note (optional)"** textarea (the `comment` column). The two status
  fields are **not** on the create form; a new episode defaults to
  `note_status = pending` and `submission_status = not_submitted`. Status is set
  afterward from the edit form or inline from the history list.
  — Rationale for `pending` default: most episodes need a Kinderkrankenschein, and
  this feeds the Phase 3 "needs attention" list; a parent marks it `not_needed`
  for the short self-declared illnesses.
- **D-12:** Cross-year date ranges (LOG-05) are refused as **inline form validation
  error** under the date fields — Save stays blocked until fixed, treated like any
  other invalid input, not a modal. Copy: a calendar-year can't be spanned; log one
  episode ending 31 Dec and another starting 1 Jan. (Exact wording is the
  UI-phase's to finalize against the copywriting contract.)

### Quick-log (LOG-10)

- **D-13:** Two taps: **(1)** a "Log sick day" primary action on the Overview
  screen; **(2)** "Save" on a `/log` form pre-filled with today's date (single
  day), the last-used child, and the last-used parent. After save it lands on that
  episode's edit view so details can be adjusted straight away ("adjust details
  afterward").
- **D-14:** "Last-used child" and "last-used parent" are stored **client-side, per
  device** (localStorage via the `platform/` module seam, or an equivalent). Each
  parent's own phone naturally settles on themselves. This is a convenience cache,
  never authoritative — the form still works with nothing stored (no pre-selection).
  — **Reversibility:** reversible.

### History screen (LOG-08)

- **D-15:** History is a **new 4th bottom-nav item**. Nav order becomes
  Overview · History · Children · Settings (`src/routes/navItems.ts` gains one
  entry; a new inline SVG glyph is added to `src/components/icons/`).
- **D-16:** Each row (reusing `ListRow`): **primary** = child name + formatted date
  range; **secondary** = parent display name + day count ("3 days" / "1 day");
  **trailing** = two compact status badges (note, submission). Exact date
  formatting and badge visuals are the UI-phase's to specify (badges likely need
  palette tokens beyond the Phase 1 accent/destructive-only budget).
- **D-17:** The list is **flat, newest episode first** — sorted by `start_date`
  descending with record `id` as the stable tiebreaker (mirrors the children
  list's `name,id` deterministic sort so two devices render the same order). No
  month grouping.
- **D-18:** Filters are an **always-visible row of three controls** at the top of
  the list — child, parent, year — defaulting to the current year, all children,
  all parents. No hidden filter state. Whether each control is a native `<select>`
  or a segmented control is a UI-phase detail; the year control's range spans the
  years that have episodes (plus the current year).

### Episode detail, editing & inline status

- **D-19:** Tapping a history row opens the **`/log` route in edit mode
  directly** — this form *is* the detail view. Every field is editable (LOG-06),
  including the two status fields (which were hidden only on create). No separate
  read-only detail screen.
- **D-20:** Changing a status **inline from a history row** (DOC-03) opens a
  **bottom sheet** containing both status groups — "Doctor's note" (3 radio rows)
  and "Submission" (3 radio rows) — so one interaction covers both. Not
  tap-to-cycle (undiscoverable, easy to overshoot). This is a new hand-built
  sheet component; the `Dialog` component is the closest existing analog.
- **D-21:** **Delete** (LOG-07) is a separated destructive "Delete episode" action
  at the bottom of the edit form, opening a **confirm dialog that reuses the
  Phase 1 `Dialog` component** (as the Archive-child flow does). No swipe-to-delete.
- **D-22:** Delete is a **hard delete** — the row is removed. v1 is online-only
  (offline writes and sync are v2), the confirm dialog is the safety net, and the
  Phase 3 counting engine derives straight from existing rows so a deleted episode
  correctly vanishes from counts. No `deleted_at` tombstone.
  — **Reversibility:** one-way — an accidentally deleted episode is unrecoverable
  from the app; adding tombstones later is a migration plus a filter on every
  entries query. Accepted: the confirm dialog is deemed sufficient for a two-person
  household, and tombstones are deferred with the rest of the offline-sync work
  (v2, OFF-*).

### Overlap warning (LOG-09)

- **D-23:** On save, if the episode overlaps an existing one, a **confirm dialog**
  (reusing `Dialog`) appears: it names the clashing child, the existing episode's
  dates and **which parent** it belongs to, and offers "Save anyway" / "Go back".
  Not an inline non-blocking banner — the modal makes the double-log deliberate.
- **D-24:** Overlap is scoped to **same child, any parent** — warn if any existing
  episode for that child shares a calendar day. Catches both "logged the same child
  twice" and "the other parent already logged this day". (The roadmap says "same
  child"; PITFALLS 12's "same parent+child" is the narrower read and misses the
  cross-parent case.) The same date for a *different child* is independent and
  never warns.
- **D-25:** The overlap check runs on both create and edit (an edit that moves
  dates into a clash warns the same way). It is a client-side check against the
  already-loaded entries list; no server-side constraint.

### Claude's Discretion

- Whether `entries` also carries stored `day_count` / `year` helper columns (D-06)
  — planner/researcher decides; if present they are server-computed on write.
- Exact `Entry` DTO field names and the `mapEntryRecord` shape, following the
  `mapChildRecord` precedent.
- The zod schema file for entries (`src/schemas/entry.ts` expected), mirroring
  `src/schemas/child.ts` — create vs. patch schemas, enum validation.
- Date-range formatting helper location and format (`src/lib/` — near
  `childDisplay.ts`), and the day-count helper (distinct-date count of the
  inclusive range).
- Whether the history filter controls are native `<select>` or segmented; the
  year-picker widget.
- The new status-sheet component's exact API and where it mounts.
- New design tokens for status-badge colors (defer to the Phase 2 UI-phase).
- Test-fixture scope for the entry/overlap/cross-year logic — but a
  `TZ=America/Los_Angeles` run of the date helpers is expected from the start
  (carried convention from Phase 1; PITFALLS 2).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project scope & decisions (authoritative)
- `.planning/PROJECT.md` — Constraints (pure static SPA, `platform/` seam, EU
  residency, dates-as-dates, derive counts on read) and the Key Decisions table
  (self-hosted PocketBase, warn-don't-block on over-limit, episode = date range,
  count every logged day as one).
- `.planning/REQUIREMENTS.md` — **LOG-01 … LOG-10** and **DOC-01 … DOC-03** are
  the Phase 2 requirements. §"Out of Scope" and §"v2 Requirements" (OFF-01/02,
  AGE-01..03) bound what must not be built.
- `.planning/ROADMAP.md` — Phase 2 section: the five success criteria and the two
  Notes bullets (every calendar day counts as one + disclaimer + single-day
  default; overlap is a warning not a block, backfill/edge-cases stay recordable).
  Also the Phase 3 section — Phase 2's data must feed the `usedDays()` engine and
  the "needs attention" list without rework.
- `.planning/phases/01-shared-household-account/01-CONTEXT.md` — the locked
  data-model conventions (D-04 api seam, D-11 date-as-string, D-12 record-id /
  idempotency, D-13 `created`/`updated`, D-15 two-parent model) that Phase 2
  extends to `entries`.

### Codebase patterns to mirror
- `src/api/children.ts` — the CRUD-surface shape `entries.ts` copies: idempotent
  create with duplicate-id recovery, explicit page limit, deterministic sort,
  abort-swallowing list.
- `src/api/map.ts`, `src/api/types.ts` — the record→DTO mapping boundary; add
  `mapEntryRecord` + `Entry` here.
- `src/api/ids.ts` — `newRecordId()`, the client-generated idempotency key.
- `src/api/dates.ts`, `src/schemas/date.ts` — `todayYmd()` and the `ymd` schema;
  reuse for `start_date` / `end_date` and the current-year bound.
- `src/hooks/useChildren.ts` — the thin TanStack Query wrapper `useEntries.ts`
  mirrors (list + invalidating mutations, `refetchOnWindowFocus` = the sync story).
- `src/lib/childrenViewState.ts` (+ test) — the pure "a failed refetch must not
  blank a loaded list" view-state pattern to reuse for the history screen.
- `src/lib/childDisplay.ts` (+ test) — precedent for a pure display-helper module
  (date-range / day-count formatting belongs here).
- `src/routes/Children.tsx` — form-open/close state, `mutation.reset()` on every
  interaction, `Dialog` usage for the destructive confirm.
- `src/components/ChildForm.tsx` — controlled inputs + zod `safeParse` + inline
  field errors + in-flight button label; the entry form follows this.
- `src/components/Dialog.tsx`, `ListRow.tsx`, `Button.tsx`, `Input.tsx`,
  `ErrorCard.tsx`, `SkeletonRow.tsx` — reused as-is.
- `src/routes/navItems.ts`, `src/components/BottomNav.tsx`,
  `src/components/icons/index.tsx` — where the 4th nav item + its glyph are added.
- `src/App.tsx` — the router; add the `/log` route inside `RequireSession` and the
  `/history` route.
- `pb_migrations/1756400100_create_children.js`,
  `pb_migrations/1756400300_create_year_configs.js` — the migration authoring
  pattern (explicit rules, autodate fields, indexes) for the `entries` migration.
- `src/guards/migrationRules.test.ts`, `src/guards/noLimitLiterals.test.ts`,
  `src/guards/noThirdPartyAssets.test.ts` — build-fences the `entries` work must
  keep green.

### Pitfalls this phase must design against
- `.planning/research/PITFALLS.md` — Pitfall **2** (date-only, non-EU `TZ` test
  run), **11** (duplicate retried creates → client-generated id), **12**
  (overlapping / double-logged days → overlap warning on save; count distinct
  dates, never range length), **13** (model vs. legal entitlement → disclaimer +
  single-day default), **1** (year-spanning range → refused at entry). §"Pitfall-
  to-Phase Mapping" rows for P2, and the "Looks Done But Isn't" checklist.

### Architecture — with the PocketBase caveat
- `.planning/research/ARCHITECTURE.md` — §"Data Model" `entries` sketch (the
  column list D-01/D-02 follow), §"Year Scoping & Annual Reset" (cross-year
  disallowed → plain `WHERE year = ?`; backfill = the form with a past
  `start_date`), §"Component Responsibilities" and the layering diagram. **Ignore**
  its "one thin JSON API service + Hono" server recommendation and any
  Appwrite/Supabase specifics — superseded by the PocketBase decision (D-01 Phase 1).
- `.planning/research/STACK.md` — React 19 / Vite / TanStack Query / date-fns / zod
  are current; date-fns is available for date-range formatting. **Ignore**
  Supabase/RLS content.

### UI contract
- `.planning/phases/01-shared-household-account/01-UI-SPEC.md` — the design system
  Phase 2 continues: spacing scale, 4 sizes / 2 weights typography, the 60/30/10
  color model (Phase 2 will need to extend the accent-only budget for status
  badges — flag for the Phase 2 UI-phase), the copywriting contract (calm,
  sentence-case, no exclamation marks), 44px tap targets, native input font-size
  16px to stop iOS zoom.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `Dialog`, `ListRow`, `Button`, `Input`, `ErrorCard`, `SkeletonRow`,
  `ArchivedSection` pattern — all directly reusable for the entry form, history
  list, overlap confirm, and delete confirm.
- `src/api/` primitives: `newRecordId()`, `todayYmd()`, `ymd` schema,
  `isAborted` / `isDuplicateId` error helpers, `mapChildRecord` precedent.
- `src/lib/childrenViewState.ts` + `childDisplay.ts` — copy the pure-module +
  co-located-test pattern for history view-state and date/day-count formatting.
- `useChildren.ts` — near-verbatim template for `useEntries.ts`.

### Established Patterns
- **api/ seam (D-04):** only `src/api/*` imports the SDK; enforced by
  `eslint.config.js` no-restricted-imports. `entries.ts` + `client.ts` only.
- **Migrations as schema-as-code (D-03):** every collection rule assigned
  explicitly; `migrationRules.test.ts` fails the build otherwise.
- **No quota literals under `src/` (D-14):** `noLimitLiterals.test.ts` bans bare
  `15` / `35`. The entry form's day count and any bounds must not trip this.
- **Deterministic list sort** with an id tiebreaker so two devices agree.
- **Mutation error handling:** flags live on the persistent TanStack mutation
  object; every open/close/switch calls `.reset()` first.
- **View-state rule:** a settled error with cached data → non-destructive banner,
  never blank the list.
- **`TZ=America/Los_Angeles`** Vitest run of date helpers from day one.

### Integration Points
- `src/App.tsx` router — new `/log` and `/history` routes inside `RequireSession`.
- `src/routes/navItems.ts` + `BottomNav` — 4th nav entry + new icon glyph.
- `src/routes/Overview.tsx` — gains the quick-log primary action (otherwise stays
  the Phase 1 placeholder).
- New `entries` migration in `pb_migrations/` (next timestamp after
  `1756400800_enable_rate_limits.js`). PocketBase CORS already allows the Pages
  origin.
- `platform/` module — the last-used-child / last-used-parent localStorage cache.

</code_context>

<specifics>
## Specific Ideas

- The entry form's structure follows `ChildForm.tsx` closely: controlled inputs,
  `zod.safeParse` on submit, inline field errors, in-flight button label, a
  `Cancel` / primary action pair.
- The inline-status bottom sheet is the one genuinely new interaction component —
  two radio groups ("Doctor's note", "Submission"), reachable from a history row
  and mirrored on the edit form.
- Quick-log flow end state: after the 2nd tap it routes to `/log?id=<new>` (edit
  mode) rather than back to Overview, so "adjust details straight afterward" is
  one continuous screen.
- Overlap dialog copy names the other parent explicitly ("Dad already logged Mila
  for 3–5 Mar") so the parent sees whether it's a genuine second illness or a
  duplicate.
- Day count shown in the history row and used in copy is the count of distinct
  `YYYY-MM-DD` dates in the inclusive range — the same primitive Phase 3's engine
  will use, so build it once in `src/lib/`.

</specifics>

<deferred>
## Deferred Ideas

- **Soft-delete tombstones for episodes** (`deleted_at`) — deferred to the v2
  offline-sync work (OFF-01/02, PITFALLS 10). v1 hard-deletes behind a confirm
  dialog (D-22).
- **Backfilling into prior calendar years** — new entries are current-year only
  (D-10); revisit only if a real need appears.
- **Stored `updated_by` / change log** for diagnosing a bad overwrite (PITFALLS
  10) — not needed until two devices can write offline.
- **Month grouping / infinite scroll** on the history list — flat newest-first is
  enough for a two-person household's volume (D-17).
- **Status-badge palette tokens** — belongs in the Phase 2 UI-phase, not planning.
- **`day_count` / `year` as true SQLite generated columns** — PocketBase doesn't
  expose them cleanly; if stored at all they're app-computed on write (D-06).
- **Swipe-to-delete** on history rows — rejected for Phase 2 (hidden, accidental);
  could revisit as polish.

</deferred>

---

*Phase: 2-Sick-Day Logging & Paperwork*
*Context gathered: 2026-08-29*
