# Phase 2: Sick-Day Logging & Paperwork - Research

**Researched:** 2026-09-02
**Domain:** PocketBase collection migration + additive `src/api/` CRUD seam + React 19 form/list screens for a date-range "episode" model, with pure date-string logic
**Confidence:** HIGH — this phase is almost entirely "extend the Phase 1 pattern to a new collection"; every pattern to copy exists on disk and was read this session.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Data model & API seam**

- **D-01:** The `entries` collection is created as a PocketBase migration (`pb_migrations/*.js`), following the exact pattern of `1756400100_create_children.js`: explicit `listRule` / `viewRule` / `createRule` / `updateRule` all set to `@request.auth.id != ""`, and `deleteRule` **granted** (`@request.auth.id != ""`) because episodes are hard-deleted from the app (contrast children, where delete is withheld). `src/guards/migrationRules.test.ts` requires every rule be assigned explicitly. — **Reversibility:** one-way — once episodes exist, changing column types or the parent/child reference shape is a data migration near year boundaries (PITFALLS 2).
- **D-02:** Column shapes: `start_date` / `end_date` are `"YYYY-MM-DD"` strings validated by the shared `ymd` zod schema (`src/schemas/date.ts`), same pattern as `children.birth_date` (D-11 from Phase 1). `note_status` and `submission_status` are text fields constrained to their three enum values each. `comment` is optional text. `child` and `parent` reference the existing `children` / `parents` collections by id. — **Reversibility:** one-way — see D-01.
- **D-03:** Status enum values are fixed by the roadmap success criteria and not open for reinterpretation: note = `not_needed` / `pending` / `received`; submission = `not_submitted` / `submitted` / `reimbursed`. Stored as text from day one (never booleans) so a future 4th state is not a migration.
- **D-04:** `src/api/entries.ts` is the only new API module and the only place the PocketBase SDK is touched for entries (D-04 from Phase 1). It exposes plain async functions — `listEntries(filter)`, `createEntry(dto)`, `updateEntry(id, patch)`, `deleteEntry(id)` — mapping raw records to an app-owned `Entry` DTO via a new `mapEntryRecord` in `src/api/map.ts`. `src/hooks/useEntries.ts` is a thin TanStack Query wrapper (list query + mutations that invalidate on success), mirroring `useChildren.ts`. Screens import only the hook module.
- **D-05:** New episodes get a client-generated 15-char record id from `src/api/ids.ts` passed explicitly on create, so a retried create trips the uniqueness constraint and is recovered with a read — identical to `createChild` (D-12 from Phase 1). This is the idempotency guarantee (PITFALLS 11).
- **D-06:** No stored `day_count` or `year` column is required by this phase, but the planner/researcher may add them as PocketBase does not support SQLite generated columns cleanly — **if added, they are derived-and-written by `src/api/entries.ts` on every write, never trusted from the client**, and the Phase 3 counting engine still counts distinct `YYYY-MM-DD` dates, not `day_count` sums (PITFALLS 12, ARCHITECTURE "counts computed on read"). Storing them is a query convenience only. — **Reversibility:** reversible — additive columns.

**Entry form (`/log` route)**

- **D-07:** The entry/edit form is a **dedicated full-screen route** (`/log`), which both the bottom nav's create action and quick-log push to; the browser back affordance returns to the origin screen. Not an inline panel and not a bottom sheet.
- **D-08:** Child is chosen with a **wrapping chip row** — one chip per active child, selected chip filled, consistent with the parent segmented control. Parent is chosen with a **segmented control** of the two seeded parent display names (there are always exactly two — D-15 from Phase 1).
- **D-09:** Dates use **two native `<input type="date">` fields**. Native returns `"YYYY-MM-DD"` directly (matches D-02), gives each phone its OS picker, adds zero dependencies. A single-day episode is entered by leaving end empty (it mirrors start on save) — reinforces the single-day default (PITFALLS 13).
- **D-10:** For a **new** episode the date is bounded to the **current calendar year** (Jan 1 – Dec 31, `todayYmd()`-derived). LOG-04 backfill is "earlier in the current year". Editing an existing episode from a past year still works. Keeps year scoping a plain `WHERE year = ?` for Phase 3. — **Reversibility:** reversible — a form-level bound, not a schema constraint.
- **D-11:** The create form shows only child + parent + start/end date + an optional **"Note (optional)"** textarea (the `comment` column). The two status fields are **not** on the create form; a new episode defaults to `note_status = pending` and `submission_status = not_submitted`. Status is set afterward from the edit form or inline from the history list. — Rationale for `pending` default: most episodes need a Kinderkrankenschein, and this feeds the Phase 3 "needs attention" list; a parent marks it `not_needed` for the short self-declared illnesses.
- **D-12:** Cross-year date ranges (LOG-05) are refused as **inline form validation error** under the date fields — Save stays blocked until fixed, treated like any other invalid input, not a modal. Copy: a calendar-year can't be spanned; log one episode ending 31 Dec and another starting 1 Jan.

**Quick-log (LOG-10)**

- **D-13:** Two taps: **(1)** a "Log sick day" primary action on the Overview screen; **(2)** "Save" on a `/log` form pre-filled with today's date (single day), the last-used child, and the last-used parent. After save it lands on that episode's edit view so details can be adjusted straight away.
- **D-14:** "Last-used child" and "last-used parent" are stored **client-side, per device** (localStorage via the `platform/` module seam, or an equivalent). Each parent's own phone naturally settles on themselves. This is a convenience cache, never authoritative — the form still works with nothing stored (no pre-selection). — **Reversibility:** reversible.

**History screen (LOG-08)**

- **D-15:** History is a **new 4th bottom-nav item**. Nav order becomes Overview · History · Children · Settings (`src/routes/navItems.ts` gains one entry; a new inline SVG glyph is added to `src/components/icons/`).
- **D-16:** Each row (reusing `ListRow`): **primary** = child name + formatted date range; **secondary** = parent display name + day count ("3 days" / "1 day"); **trailing** = two compact status badges (note, submission). Exact date formatting and badge visuals are the UI-phase's to specify.
- **D-17:** The list is **flat, newest episode first** — sorted by `start_date` descending with record `id` as the stable tiebreaker (mirrors the children list's `name,id` deterministic sort). No month grouping.
- **D-18:** Filters are an **always-visible row of three controls** at the top of the list — child, parent, year — defaulting to the current year, all children, all parents. No hidden filter state. The year control's range spans the years that have episodes (plus the current year).

**Episode detail, editing & inline status**

- **D-19:** Tapping a history row opens the **`/log` route in edit mode directly** — this form *is* the detail view. Every field is editable (LOG-06), including the two status fields (which were hidden only on create). No separate read-only detail screen.
- **D-20:** Changing a status **inline from a history row** (DOC-03) opens a **bottom sheet** containing both status groups — "Doctor's note" (3 radio rows) and "Submission" (3 radio rows) — so one interaction covers both. Not tap-to-cycle. This is a new hand-built sheet component; the `Dialog` component is the closest existing analog.
- **D-21:** **Delete** (LOG-07) is a separated destructive "Delete episode" action at the bottom of the edit form, opening a **confirm dialog that reuses the Phase 1 `Dialog` component** (as the Archive-child flow does). No swipe-to-delete.
- **D-22:** Delete is a **hard delete** — the row is removed. v1 is online-only, the confirm dialog is the safety net, and the Phase 3 counting engine derives straight from existing rows so a deleted episode correctly vanishes from counts. No `deleted_at` tombstone. — **Reversibility:** one-way — accepted; tombstones deferred with the rest of the offline-sync work (v2, OFF-*).

**Overlap warning (LOG-09)**

- **D-23:** On save, if the episode overlaps an existing one, a **confirm dialog** (reusing `Dialog`) appears: it names the clashing child, the existing episode's dates and **which parent** it belongs to, and offers "Save anyway" / "Go back". Not an inline non-blocking banner.
- **D-24:** Overlap is scoped to **same child, any parent** — warn if any existing episode for that child shares a calendar day. The same date for a *different child* is independent and never warns.
- **D-25:** The overlap check runs on both create and edit. It is a client-side check against the already-loaded entries list; no server-side constraint.

### Claude's Discretion

- Whether `entries` also carries stored `day_count` / `year` helper columns (D-06) — planner/researcher decides; if present they are server-computed on write.
- Exact `Entry` DTO field names and the `mapEntryRecord` shape, following the `mapChildRecord` precedent.
- The zod schema file for entries (`src/schemas/entry.ts` expected), mirroring `src/schemas/child.ts` — create vs. patch schemas, enum validation.
- Date-range formatting helper location and format (`src/lib/` — near `childDisplay.ts`), and the day-count helper (distinct-date count of the inclusive range).
- Whether the history filter controls are native `<select>` or segmented; the year-picker widget.
- The new status-sheet component's exact API and where it mounts.
- New design tokens for status-badge colors (defer to the Phase 2 UI-phase).
- Test-fixture scope for the entry/overlap/cross-year logic — but a `TZ=America/Los_Angeles` run of the date helpers is expected from the start (carried convention from Phase 1; PITFALLS 2).

### Deferred Ideas (OUT OF SCOPE)

- **Soft-delete tombstones for episodes** (`deleted_at`) — deferred to the v2 offline-sync work (OFF-01/02, PITFALLS 10). v1 hard-deletes behind a confirm dialog (D-22).
- **Backfilling into prior calendar years** — new entries are current-year only (D-10).
- **Stored `updated_by` / change log** — not needed until two devices can write offline.
- **Month grouping / infinite scroll** on the history list — flat newest-first is enough (D-17).
- **Status-badge palette tokens** — belongs in the Phase 2 UI-phase, not planning.
- **`day_count` / `year` as true SQLite generated columns** — PocketBase doesn't expose them cleanly; if stored at all they're app-computed on write (D-06).
- **Swipe-to-delete** on history rows — rejected for Phase 2.
- Quota counting, `usedDays()`, overview grid, near-limit / over-cap warnings, "needs attention" list, year-config editing UI (Phase 3).
- Service worker, offline viewing, install, update flow, TanStack Query cache persistence (Phase 4).
- Age-12 eligibility logic (v2 — AGE-*).
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LOG-01 | Log an episode: child, parent, start date, end date | `entries` migration (relation `child`/`parent`, `start_date`/`end_date` text) + `createEntry` mirroring `createChild`; `EntryForm` mirrors `ChildForm` (§Architecture Patterns 1–4) |
| LOG-02 | Single-day episode = start and end same date | D-09: empty end mirrors start on save; `entryInput` zod default (§Pattern 5). Day-count helper returns `1` for equal dates (§Pattern 8) |
| LOG-03 | Every calendar day in range counts as one | Day-count = distinct `YYYY-MM-DD` in inclusive range via `Date.UTC` iteration, no DST exposure (§Pattern 8, §Pitfall 3). Phase 3 owns the actual quota sum |
| LOG-04 | Backfill past dates within the current year | D-10: native `<input type="date">` `min`/`max` bounded to `todayYmd()` year; no timestamp involved (§Pattern 6) |
| LOG-05 | Reject a range crossing a calendar-year boundary | Pure string check `start.slice(0,4) === end.slice(0,4)`; inline field error (§Pattern 7, §Pitfall 1) |
| LOG-06 | Edit any field of a logged episode | `/log?id=` edit mode reads from `useEntries()` cache; `updateEntry` mirrors `updateChild` partial patch (§Pattern 3, §Pattern 9) |
| LOG-07 | Delete a logged episode | `deleteEntry` — the one `.delete(` call the api layer is *allowed* to make (contrast children guard); `Dialog` confirm; invalidate `['entries']` (§Pattern 10) |
| LOG-08 | History list, newest first, filter by child/parent/year | Single unfiltered `['entries']` list query; client-side sort `-start_date,id` + client-side filter; `childrenViewState` pattern for non-blocking refetch errors (§Pattern 11) |
| LOG-09 | Warn on overlap with an existing episode for the same child | Client-side inclusive-range overlap test against loaded list, same child any parent, excluding self (§Pattern 12, §Pitfall 5) |
| LOG-10 | Quick-log: two taps from home, today + last-used child | `platform/prefs.ts` localStorage cache (D-14); Overview primary button → `/log` prefilled → save → `replace` to `/log?id=` edit (§Pattern 13) |
| DOC-01 | Doctor's-note status: not needed / pending / received | `note_status` text column, enum `not_needed`/`pending`/`received` in `src/schemas/entry.ts`; default `pending` set in `createEntry` (§Pattern 1, §Pattern 5) |
| DOC-02 | Submission status: not submitted / submitted / reimbursed | `submission_status` text column, enum `not_submitted`/`submitted`/`reimbursed`; default `not_submitted` set in `createEntry` |
| DOC-03 | Update either status from detail and from history list | Edit form radio groups + new `StatusSheet` bottom sheet from a history row; both call `updateEntry` (§Pattern 9, §Pattern 14) |
</phase_requirements>

---

## Summary

Phase 2 is a near-mechanical extension of the Phase 1 architecture: one new PocketBase collection (`entries`) authored as a migration in the exact style of `1756400100_create_children.js`, one new `src/api/entries.ts` CRUD module copied from `src/api/children.ts` (idempotent client-id create, abort-swallowing list, app-owned DTO via `mapEntryRecord`), one `src/hooks/useEntries.ts` copied from `useChildren.ts` (list query with `refetchOnWindowFocus`/`refetchOnMount` as the sync mechanism, mutations that invalidate `['entries']`), and one `src/schemas/entry.ts` copied from `src/schemas/child.ts` (create + patch schemas, `ymd` reused for the two dates, `z.enum` for the two status fields). The UI is three surfaces — a full-screen `/log` route (`EntryForm`, modelled on `ChildForm`), a new `/history` route + 4th nav item, and a Overview quick-log button — plus one genuinely new interaction component, the `StatusSheet` bottom sheet.

The only real logic in the phase is date handling, and it is all trivial string work that **must not** introduce `new Date()` on `"YYYY-MM-DD"` values (Pitfall 1/2, the reason Phase 1 built `todayYmd()`, `isValidYmd`, and `bornLine` as pure string code). Cross-year rejection is `start.slice(0,4) === end.slice(0,4)`. Overlap detection is the inclusive-range test `aStart <= bEnd && bStart <= aEnd` on lexically-comparable date strings, run client-side against the already-loaded entries list (D-25 — no PocketBase filter query needed). Day count is the distinct-date count of an inclusive range, computed with `Date.UTC` arithmetic (UTC has no DST, so this is exact across the 29 Mar / 25 Oct transitions) — the same primitive Phase 3's engine will reuse, so it belongs in `src/lib/`.

**Primary recommendation:** Add **no new npm dependencies**. Continue the Phase 1 pure-string / `Date.UTC`-round-trip date convention (do not add `date-fns`). Author the `entries` migration with `child`/`parent` as PocketBase `relation` fields (`maxSelect: 1`, `cascadeDelete: false`, `collectionId` looked up via `app.findCollectionByNameOrId(...)`), the two status fields as plain `text` columns with the enum enforced only in `src/schemas/entry.ts` (per D-03's "a 4th state is not a migration" rationale), and `deleteRule` granted to `@request.auth.id != ""`. Do **not** add `day_count` / `year` helper columns — derive both.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Episode persistence + access control | Database / Storage (PocketBase collection + rules) | — | Same as `children`: the collection rules ARE the authorization; there is no server code tier in this stack |
| Record ↔ DTO mapping, idempotent create, enum defaults on write | API seam (`src/api/entries.ts`) | — | D-04 layering — the only module that imports the SDK for entries; "never trust the client" (D-06) is expressed here since there is no server middleware |
| Server-state cache, refetch-as-sync, mutation invalidation | Data hooks (`src/hooks/useEntries.ts`) | — | Mirrors `useChildren`; `refetchOnWindowFocus` is the entire ACCT-03 cross-device story |
| Input validation (date shape, real-calendar-date, enum membership, end≥start) | Client — `src/schemas/entry.ts` (zod) | API seam (`.parse()` before SDK call) | Shared-type validation pattern from `src/schemas/child.ts`; the form renders its own copy of the messages |
| Cross-year rejection, overlap detection, single-day mirroring, current-year bound | Client — route/component + `src/lib/` pure helpers | — | Pure date-string logic; no server round-trip; overlap runs against the loaded list (D-25) |
| Date-range formatting, day-count | Client — `src/lib/` pure module (near `childDisplay.ts`) | — | Presentation + a primitive Phase 3 reuses; must be `TZ`-tested |
| Last-used child/parent cache | Browser / Client — `src/platform/` (localStorage) | — | Per-device convenience only (D-14); `platform/` seam isolates the browser API |
| Routing (`/log`, `/history`), nav | Client — `src/App.tsx` + `src/routes/navItems.ts` | — | react-router-dom v7 already in place; add routes under `RequireSession` |

## Standard Stack

### Core — already installed, no change

| Library | Version (verified this session) | Purpose | Why Standard |
|---------|--------------------------------|---------|--------------|
| react | 19.2.x `[VERIFIED: package.json:14]` | UI | Phase 1 baseline |
| react-dom | 19.2.x `[VERIFIED: package.json:15]` | DOM + `createPortal` for `Dialog`/`StatusSheet` | Phase 1 `Dialog.tsx` already uses `createPortal` |
| react-router-dom | 7.18.x `[VERIFIED: package.json:16]` | `/log`, `/history` routes, `useSearchParams`, `useNavigate`, `useLocation` | Phase 1 router (`src/App.tsx`) — research-sanctioned alternative to TanStack Router (STATE.md) |
| @tanstack/react-query | 5.102.x `[VERIFIED: package.json:8]` | `useEntries` list query + mutations | Phase 1 `useChildren` uses the identical shape |
| pocketbase (SDK) | 0.28.x `[VERIFIED: package.json:13]` | `src/api/client.ts` only | D-04 seam; import banned elsewhere by `eslint.config.js` |
| zod | 4.5.x `[VERIFIED: package.json:11]` | `src/schemas/entry.ts` | `src/schemas/child.ts` + `src/schemas/date.ts` precedent |

### Dev tooling — already installed

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| vitest | 4.1.x `[VERIFIED: package.json:37]` | unit tests (`*.test.ts` co-located) | `npm test` |
| cross-env | 10.1.x `[VERIFIED: package.json:26]` | `npm run test:tz` = `TZ=America/Los_Angeles vitest run` `[VERIFIED: package.json:8-9 scripts]` | **All date helpers this phase MUST pass under this** (CONTEXT Claude's Discretion) |
| typescript | ~6.0.2 `[VERIFIED: package.json:36]` | `tsc -b` in `npm run build` | note: repo is on TS 6.x, not the 5.9/7.0 named in CLAUDE.md — a stale doc, not a blocker |
| eslint 10 + typescript-eslint 8 | `[VERIFIED: package.json:29,35]` | `no-restricted-imports` fence on `pocketbase` | `src/api/entries.ts` is exempt only via being under `src/api/`; wait — it is NOT `client.ts`, so it must import `pb` from `./client`, never `pocketbase` directly `[VERIFIED: eslint.config.js:22-42]` |

### NOT adding

| Candidate | Verdict | Reason |
|-----------|---------|--------|
| `date-fns` | **Do not add** | Named in CLAUDE.md TL;DR as *available*, and `.planning/research/STACK.md:23` lists it, but it is **not in `package.json`** and Phase 1 deliberately built pure-string date code instead (`src/api/dates.ts`, `src/schemas/date.ts`, `src/lib/childDisplay.ts` — all read this session, none import a date lib). Every date operation this phase needs is one line of string/`Date.UTC` code. Adding it contradicts PROJECT.md D-20 (minimal deps, GDPR Art. 9) and the `noThirdPartyAssets` ethos. Revisit only if the Phase 3 quota engine proves hairy. |
| `@tanstack/react-query-persist-client`, `idb-keyval` | Out of scope | Phase 4 (offline viewing). `src/lib/queryClient.ts:37-38` comment: "Phase 4 layers cache persistence on top of this". |
| `@testing-library/react` | Out of scope | Deliberately absent (`src/guards/childrenScreenState.test.ts:6-8`). Component behaviour is guarded by source-scan tests + pure-logic unit tests, not render tests. |
| any component/icon library | Banned | UI-SPEC Design System; `noThirdPartyAssets` guard. `HistoryIcon` + `StatusSheet` are hand-authored. |

**Installation:** none.

## Package Legitimacy Audit

This phase installs **no external packages**. The one candidate considered and rejected:

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `date-fns` | npm | mature (pub. 2026-05-29) | ~100M/wk | github.com/date-fns/date-fns | `OK` `[VERIFIED: gsd-tools package-legitimacy check]` | **NOT ADDED** — architectural choice, not a safety concern (see Standard Stack "NOT adding") |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
  Overview screen ──"Log sick day"──┐
  (quick-log, D-13)                 │  reads platform/prefs (last child/parent)
                                    ▼
  BottomNav "＋"/History ──────► /log route  (EntryForm)
                                    │
                                    │  on submit:
                                    │   1. entryInput.safeParse  ── inline field errors (LOG-01/02/05)
                                    │   2. cross-year check       ── inline error, blocks (LOG-05)
                                    │   3. overlap check vs useEntries() list, same child (LOG-09)
                                    │        └─ hit ─► Dialog "Save anyway"/"Go back" (D-23)
                                    ▼
                    useEntryMutations.add / edit  (TanStack useMutation)
                                    │
                                    ▼
                    src/api/entries.ts  ──── the ONLY entries SDK caller (D-04)
                       createEntry: newRecordId() + enum defaults + child/parent id
                       updateEntry: partial patch
                       deleteEntry: pb.collection('entries').delete(id)   ◄── allowed here
                       listEntries: getList(1, LIMIT, {sort:'-start_date,id'}), swallow abort
                                    │
                                    ▼  pb (src/api/client.ts)  ──HTTPS──► PocketBase  entries collection
                                    │                                     (5 rules explicit; delete GRANTED)
                                    ▼
                    mapEntryRecord (src/api/map.ts) ──► Entry DTO
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
        useEntries()  ['entries'] query      /history route
        refetchOnWindowFocus = sync          client-side filter (child/parent/year, D-18)
                    │                         client-side sort already applied
                    ▼                         ListRow + StatusBadge meta-row
        History row ──tap body──► /log?id= (edit mode, D-19)
        History row ──tap badges──► StatusSheet (bottom sheet, D-20) ──► updateEntry
```

### Recommended Project Structure (new/changed files)

```
pb_migrations/
  1756400900_create_entries.js      # NEW — next timestamp after 1756400800_enable_rate_limits.js
src/
  api/
    entries.ts                      # NEW — CRUD surface, copy of children.ts
    entries.test.ts                 # NEW — copy of children.test.ts (mock ./client, ./ids)
    map.ts                          # EDIT — add mapEntryRecord + Entry export
    map.test.ts                     # EDIT — add mapEntryRecord cases
    types.ts                        # EDIT — add Entry interface + status union types
  schemas/
    entry.ts                        # NEW — entryInput / entryPatch, ymd x2, z.enum x2
    entry.test.ts                   # NEW
  hooks/
    useEntries.ts                   # NEW — copy of useChildren.ts
  lib/
    entryDisplay.ts                 # NEW — formatDateRange(), dayCount()  (pure, TZ-tested)
    entryDisplay.test.ts            # NEW — includes TZ + DST-date fixtures
    entryOverlap.ts                 # NEW — pure overlap predicate  (or fold into entryDisplay)
    entryOverlap.test.ts            # NEW
    historyViewState.ts             # OPTIONAL — reuse childrenViewState pattern, or import it generically
  platform/
    prefs.ts                        # NEW — last-used child/parent localStorage cache (try/catch)
  routes/
    Log.tsx                         # NEW — the /log screen (renders EntryForm)
    History.tsx                     # NEW — the /history screen
    Overview.tsx                    # EDIT — add the quick-log primary button
    navItems.ts                     # EDIT — insert { to:'/history', label:'History', Icon: HistoryIcon }
  components/
    EntryForm.tsx / .module.css     # NEW — modelled on ChildForm.tsx
    ChildChips.tsx / .module.css    # NEW
    ParentSegmented.tsx / .module.css # NEW
    StatusBadge.tsx / .module.css   # NEW
    StatusSheet.tsx / .module.css   # NEW — hand-built, sibling to Dialog.tsx
    icons/index.tsx                 # EDIT — add HistoryIcon
  App.tsx                           # EDIT — /log and /history routes under RequireSession
  styles/tokens.css                 # EDIT — add --color-status-attention (per UI-SPEC)
src/guards/
  entriesApiSurface.test.ts         # OPTIONAL — assert deleteEntry IS present but scoped to 'entries' only
```

### Pattern 1: The `entries` collection migration

**What:** A new `pb_migrations/1756400900_create_entries.js` constructed with `new Collection(...)`, all five rules explicit, `deleteRule` **granted**.
**When to use:** Exactly once. Timestamp must be `> 1756400800` (the current latest `[VERIFIED: pb_migrations/ listing]`).
**Source:** structure verified against `pb_migrations/1756400100_create_children.js:26-50` and `1756400300_create_year_configs.js:22-48` (both read this session); `RelationField.collectionId` / `.cascadeDelete` / `.maxSelect` verified against `pb_data/types.d.ts:11752-11805` (read this session).

```javascript
/// <reference path="../pb_data/types.d.ts" />

// Creates the `entries` collection — one row per sick-day episode (LOG-01, DOC-01/02).
// Follows 1756400100_create_children.js: all five API rules assigned explicitly
// (src/guards/migrationRules.test.ts fails the build otherwise). Unlike children,
// deleteRule is GRANTED — episodes are hard-deleted from the app (D-01/D-22).
//
// Columns:
//   child / parent      relation, maxSelect 1, required, cascadeDelete FALSE.
//                       children are soft-archived and parents never deleted, so
//                       cascade would never fire anyway; FALSE makes that explicit
//                       and stops a future hard delete taking history with it.
//   start_date/end_date "YYYY-MM-DD" strings. PocketBase `date` stores a full ISO
//                       datetime, so — exactly like children.birth_date — the
//                       app-level zod schema (src/schemas/entry.ts) is what enforces
//                       the date-only shape. Stored as `date` type for query/sort;
//                       the mapper strips to the YYYY-MM-DD prefix (map.ts nullableYmd).
//   note_status         text. Enum (not_needed|pending|received) enforced in
//                       src/schemas/entry.ts ONLY — no column `pattern` — so adding
//                       a 4th state later is a code change, not a migration (D-03).
//   submission_status   text. Enum (not_submitted|submitted|reimbursed), same rule.
//   comment             optional text.
//   created / updated   autodate (D-13).
migrate(
  (app) => {
    const children = app.findCollectionByNameOrId('children');
    const parents = app.findCollectionByNameOrId('parents');

    const collection = new Collection({
      type: 'base',
      name: 'entries',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: '@request.auth.id != ""', // GRANTED (contrast children: null)
      fields: [
        { type: 'relation', name: 'child', required: true, collectionId: children.id, cascadeDelete: false, maxSelect: 1, minSelect: 1 },
        { type: 'relation', name: 'parent', required: true, collectionId: parents.id, cascadeDelete: false, maxSelect: 1, minSelect: 1 },
        { type: 'date', name: 'start_date', required: true },
        { type: 'date', name: 'end_date', required: true },
        { type: 'text', name: 'note_status', required: true, max: 20 },
        { type: 'text', name: 'submission_status', required: true, max: 20 },
        { type: 'text', name: 'comment', required: false, max: 2000 },
        { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX `idx_entries_child_start` ON `entries` (`child`, `start_date`)',
        'CREATE INDEX `idx_entries_start` ON `entries` (`start_date`)',
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('entries');
    app.delete(collection);
  },
);
```

`[ASSUMED]` The exact `relation` field-object key names (`collectionId`, `cascadeDelete`, `maxSelect`, `minSelect`) as accepted by the **plain-object** field form in a v0.40.1 JS migration. The *interface* is confirmed in `pb_data/types.d.ts:11752-11805`; the Phase 1 migrations only exercise `text`/`date`/`autodate`/`number` plain objects, not `relation`. **The planner must add a task step that runs the migration against the local PocketBase and inspects `GET /api/collections/entries` before building on it** — same "verify against the live instance" discipline Phase 1 used for the duplicate-id behaviour (`deploy/README.md`, 01-03-SUMMARY D3). If the plain object is rejected, the fallback is `new RelationField({...})` / `new SelectField({...})` constructor form (both classes exist: `pb_data/types.d.ts:551,561`).

**Alternative for status columns — `select` field:** PocketBase has a native `select` type (`pb_data/types.d.ts:11909-11976`, `maxSelect`/`values`). It would give DB-level enum validation and Admin-UI dropdowns. **Rejected** per D-03: a `select` field's `values` list is schema — adding a 4th status becomes a migration, which D-03 explicitly wants to avoid. Plain `text` + zod enum keeps the 4th-state path a one-line schema edit. (This is the same trade-off `children.birth_date` already makes: `date` column, zod does the real enforcement.)

### Pattern 2: `src/api/entries.ts` — additive CRUD surface

**What:** A new module copied almost verbatim from `src/api/children.ts` (read this session, 90 lines).
**Source:** `src/api/children.ts:1-90`, `src/api/config.ts:1-29` (the neighbour it slots beside — 01-03-SUMMARY "Next Phase Readiness").

Key deltas from `children.ts`:
- `const COLLECTION = 'entries';`
- `const LIST_SORT = '-start_date,id';` (D-17 — descending start, id tiebreaker). `children.ts:15` uses `'name,id'`.
- `PAGE_LIMIT = 500` — keep the explicit bound (`children.ts:20`, T-01-16). A two-person household logs well under this per lifetime; the list is fetched whole and filtered client-side (D-18/D-25 need the full set loaded).
- `listEntries()` — identical to `listChildren()`: `getList(1, PAGE_LIMIT, { sort: LIST_SORT })`, `catch (err) { if (isAborted(err)) return []; throw err; }` (Pitfall A / `children.ts:31-34`).
- `createEntry(input)` — `const dto = entryInput.parse(input); const id = newRecordId();` then the body maps camel→snake and **sets the enum defaults here** (D-06 "never trusted from client"): `note_status: dto.noteStatus ?? 'pending'`, `submission_status: dto.submissionStatus ?? 'not_submitted'`. Same `try { create } catch (isDuplicateId) { return mapEntryRecord(await getOne(id)) }` recovery as `children.ts:53-62` (D-05, Pitfall 11).
- `updateEntry(id, patch)` — `const dto = entryPatch.parse(patch); const body = {};` then `if (dto.x !== undefined) body.<snake> = dto.x;` per field, exactly like `updateChild` (`children.ts:70-77`). Relations are set by id string.
- `deleteEntry(id)` — `await pb.collection('entries').delete(id); ` **This is the one place `.delete(` is legitimate.** `src/guards/childrenApiSurface.test.ts` only forbids it in `children.ts`. If the planner adds an `entriesApiSurface.test.ts` it should assert the delete call is scoped to the `'entries'` collection and nothing else.
- Relation values: on read, `mapEntryRecord` takes `record.child` / `record.parent` which are **id strings** when the query does not `expand`. Do not `expand` — the screens already have the children list (`useChildren`) and parents (a new `useParents`/`listParents` from `config.ts:11`) to resolve names locally. This keeps the DTO flat and avoids the SDK `expand` metadata (D-04 "no SDK collection metadata crosses this boundary", `types.ts:1-3`).

### Pattern 3: `mapEntryRecord` + `Entry` DTO

**Source:** `src/api/map.ts:1-54`, `src/api/types.ts:1-27` (both read this session).

```typescript
// src/api/types.ts additions
export type NoteStatus = 'not_needed' | 'pending' | 'received';
export type SubmissionStatus = 'not_submitted' | 'submitted' | 'reimbursed';

export interface Entry {
  id: string;
  childId: string;            // relation id string (no expand)
  parentId: string;
  startDate: string;          // "YYYY-MM-DD" — never "" (both required)
  endDate: string;            // "YYYY-MM-DD"
  noteStatus: NoteStatus;
  submissionStatus: SubmissionStatus;
  comment: string | null;     // "" -> null, per map.ts str/nullable convention
  createdAt: string;
  updatedAt: string;
}
```

```typescript
// src/api/map.ts addition — reuse the existing nullableYmd (map.ts:23-27) and str (map.ts:8-10)
export function mapEntryRecord(record: Recordish): Entry {
  return {
    id: str(record.id),
    childId: str(record.child),
    parentId: str(record.parent),
    startDate: nullableYmd(record.start_date) ?? '',   // required column, but be defensive like children
    endDate: nullableYmd(record.end_date) ?? '',
    noteStatus: str(record.note_status) as NoteStatus,
    submissionStatus: str(record.submission_status) as SubmissionStatus,
    comment: str(record.comment) === '' ? null : str(record.comment),
    createdAt: str(record.created),
    updatedAt: str(record.updated),
  };
}
```

`[VERIFIED: src/api/map.ts:23-27]` `nullableYmd` already exists and does exactly the "PocketBase `date` returns `2019-04-25 00:00:00.000Z`, keep only the `YYYY-MM-DD` prefix" job — quote: `const match = /^(\d{4}-\d{2}-\d{2})/.exec(v.trim()); return match ? match[1] : null;`

### Pattern 4: `src/hooks/useEntries.ts`

**Source:** `src/hooks/useChildren.ts:1-69` (read this session) — copy structure exactly.

```typescript
export const entriesQueryKey = ['entries'] as const;

export function useEntries() {
  return useQuery<Entry[]>({
    queryKey: entriesQueryKey,
    queryFn: () => listEntries(),
    refetchOnWindowFocus: true,   // ACCT-03 cross-device sync — same as useChildren:31
    refetchOnMount: true,
    staleTime: 0,
  });
}

export function useEntryMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: entriesQueryKey });
  const add = useMutation({ mutationFn: (i: EntryInput) => createEntry(i), onSuccess });
  const edit = useMutation({ mutationFn: ({ id, patch }: { id: string; patch: EntryPatch }) => updateEntry(id, patch), onSuccess });
  const remove = useMutation({ mutationFn: (id: string) => deleteEntry(id), onSuccess });
  return { add, edit, remove };
}
```

`[VERIFIED: src/hooks/useChildren.ts:44-46]` mutation-invalidation idiom, quote: `const onSuccess = () => queryClient.invalidateQueries({ queryKey: childrenQueryKey });`

### Pattern 5: `src/schemas/entry.ts` (create + patch)

**Source:** `src/schemas/child.ts:1-51`, `src/schemas/date.ts:31-34` (both read this session).

- Reuse `import { ymd } from './date';` for `startDate` and a nullable/optional `endDate`.
- `endDate` on **input**: `z.preprocess(v => (v === '' || v == null ? undefined : v), ymd.optional())` — an empty end means "mirror start" (D-09), resolved in the form/api, not the schema.
- Status enums: `z.enum(['not_needed','pending','received'])` and `z.enum(['not_submitted','submitted','reimbursed'])`. On `entryInput` make them `.optional()` (create form doesn't send them — D-11); `createEntry` supplies the defaults.
- `child` / `parent`: `z.string().min(1)` (relation id).
- `comment`: `z.string().trim().max(2000).optional()` → `'' ` normalises to `null` at the api layer like `children.ts:49`.
- Cross-year and end≥start are **not** in the zod schema (they need a good UX message and the form owns the copy — `ChildForm.tsx:25-27` renders its own strings, not schema messages). Put them in a pure helper `validateEntryDates(start, end)` in `src/lib/` returning a discriminated error, and call it from the form. The UI-SPEC copy strings (`02-UI-SPEC.md` Copywriting Contract) are the source of truth for wording.

**Enum-value provenance:** `[VERIFIED: .planning/phases/02-sick-day-logging-paperwork/02-CONTEXT.md:75-76]` — quote: "note = `not_needed` / `pending` / `received`; submission = `not_submitted` / `submitted` / `reimbursed`". Cross-checked against `02-UI-SPEC.md:190-197` badge-label table.

### Pattern 6: Native date inputs bounded to the current year (D-10, LOG-04)

```tsx
const yearStart = `${todayYmd().slice(0, 4)}-01-01`;   // todayYmd from src/api/dates.ts
const yearEnd   = `${todayYmd().slice(0, 4)}-12-31`;
// create mode:
<input type="date" value={start} min={yearStart} max={yearEnd} onChange={e => setStart(e.target.value)} />
```

`[VERIFIED: src/api/dates.ts:5-11]` `todayYmd()` builds the string from **local** calendar parts — quote: `const year = now.getFullYear(); const month = String(now.getMonth() + 1).padStart(2, '0'); ... return ` + "`${year}-${month}-${day}`" + ` ;` — and its own comment warns against `.toISOString()` slicing. Use `todayYmd()`, never `new Date().toISOString()`.

- Edit mode of a **past-year** episode: drop the `min`/`max` bound (D-10 "Editing an existing episode from a past year still works"), or set the bound to that episode's own year.
- `min`/`max` on `<input type="date">` is advisory on some mobile browsers — the cross-year + current-year checks in Pattern 7 are the real gate.
- 16px font-size on the input to stop iOS zoom (`02-UI-SPEC.md` Typography; Phase 1 `Input` convention).

### Pattern 7: Cross-year rejection + end≥start (LOG-05 / D-12, Pitfall 1)

```typescript
// src/lib/entryDates.ts — pure, no Date objects on the YYYY-MM-DD strings
export type EntryDateError =
  | { code: 'end_before_start' }
  | { code: 'cross_year' }
  | { code: 'outside_current_year'; year: string };

export function validateEntryDates(
  start: string, end: string, opts: { enforceCurrentYear: boolean }
): EntryDateError | null {
  if (end < start) return { code: 'end_before_start' };           // lexical compare is correct for zero-padded YYYY-MM-DD
  if (start.slice(0, 4) !== end.slice(0, 4)) return { code: 'cross_year' };
  if (opts.enforceCurrentYear) {
    const y = todayYmd().slice(0, 4);
    if (start.slice(0, 4) !== y) return { code: 'outside_current_year', year: y };
  }
  return null;
}
```

The form maps each `code` to the verbatim UI-SPEC string and renders it in the shared error slot under the date block (`02-UI-SPEC.md` — "the date block gets a shared error slot for LOG-05"). Save stays blocked while non-null (`ChildForm.tsx:45-65` shows the "safeParse → set field errors → return early" shape to copy).

`[VERIFIED: src/schemas/date.ts:10-29]` `isValidYmd` already exists to reject `2025-02-29` etc. via a `Date.UTC` round-trip — quote: `const date = new Date(Date.UTC(year, month - 1, day)); return (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day);`. The `ymd` schema (`date.ts:31-34`) chains `.regex(...).refine(isValidYmd, ...)`. Reuse it — do not re-implement calendar validation.

### Pattern 8: Day count for an inclusive range (LOG-03, Pitfall 3)

```typescript
// src/lib/entryDisplay.ts — UTC arithmetic: UTC has no DST, so this is exact
// across 29 Mar 2026 and 25 Oct 2026 (Blockers/Concerns in STATE.md).
export function dayCount(start: string, end: string): number {
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  const a = Date.UTC(ys, ms - 1, ds);
  const b = Date.UTC(ye, me - 1, de);
  return Math.round((b - a) / 86_400_000) + 1;   // inclusive of both endpoints
}
// dayCount('2026-03-04','2026-03-04') === 1     (single day, D-09 / LOG-02)
// dayCount('2026-03-28','2026-03-30') === 3     (spans spring-forward)
// dayCount('2026-10-24','2026-10-26') === 3     (spans fall-back)
```

Do **not** use `(new Date(end) - new Date(start)) / 86400000` — `new Date('2026-03-04')` is parsed as UTC midnight and any later local-time formatting shifts the day (Pitfall 2). `Date.UTC(y, m-1, d)` from split integers never touches a timezone.

The **plural** copy ("1 day" / "3 days") is a formatting helper next to `dayCount`, per `02-UI-SPEC.md:186` and D-16.

### Pattern 9: Date-range display formatting (D-16, UI-SPEC)

**Source:** `src/lib/childDisplay.ts:1-23` (read this session) — the `MONTHS` array + string-split approach.

```typescript
// src/lib/entryDisplay.ts — extends the childDisplay.ts MONTHS pattern, no new Date()
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// single day        -> "4 Mar 2026"
// same month        -> "3–5 Mar 2026"
// same year         -> "28 Feb – 3 Mar 2026"
// (cross-year impossible — rejected at entry)
```

`[VERIFIED: src/lib/childDisplay.ts:15-23]` `bornLine` formats purely by `birthDate.split('-')` — quote: `const [year, month, day] = parts; const monthName = MONTHS[Number(month) - 1];` — its comment: "Formatted purely by splitting the string — never via `new Date()` — so it cannot shift a day across a timezone (D-11)." Follow this exactly. `entryDisplay.test.ts` MUST run under `npm run test:tz`.

### Pattern 10: Hard delete (LOG-07 / D-21 / D-22)

- `EntryForm` edit mode: a separated `destructive`-variant `Button` at the bottom (after an `--space-xl` gap — `02-UI-SPEC.md:252`) opens the `Dialog`.
- Reuse `src/components/Dialog.tsx` exactly as `Children.tsx:192-205` does for archive: `open`, `title`, `confirmLabel="Delete"`, `cancelLabel="Keep"`, `confirmVariant="destructive"`, `confirmInFlight={remove.isPending}`, inline error inside the dialog body on failure.
- `remove.mutate(id, { onSuccess: () => navigate('/history') })`. `onSuccess` in the hook already invalidates `['entries']`.
- `remove.reset()` on every open/close (WR-03 pattern, `Children.tsx:54-62`).

`[VERIFIED: src/routes/Children.tsx:192-205]` the `Dialog` reuse shape for a destructive confirm, incl. `confirmVariant="destructive"` and the inline `{archive.isError ? <span className={styles.dialogError}>...` error.

### Pattern 11: History list + client-side filter (LOG-08 / D-17 / D-18)

- **One** query: `useEntries()` → `['entries']`, unfiltered, whole collection. Sorting is server-side (`-start_date,id`) and trusted, like `listChildren`'s `name,id`.
- Filtering (child / parent / year) is **client-side** over `data`: `.filter(e => (childFilter === 'all' || e.childId === childFilter) && (parentFilter === 'all' || e.parentId === parentFilter) && e.startDate.slice(0,4) === yearFilter)`.
- Year-filter option list: `[...new Set(entries.map(e => e.startDate.slice(0,4))), currentYear]` sorted desc (D-18, `02-UI-SPEC.md:211`).
- View-state: reuse the `src/lib/childrenViewState.ts` decision (read this session) — a settled error **with** cached rows shows a non-blocking `ErrorCard` banner and keeps the list; only a first-load error with no data hides it. Either import `childrenView` generically (it takes a plain `{isPending,isError,hasData}` — `childrenViewState.ts:6-16`) or copy it to `historyViewState.ts`. `[VERIFIED: src/lib/childrenViewState.ts:33-41]` — quote: `if (state.hasData) { return { status: 'ready', refetchFailed: state.isError }; }`
- Empty states (never-logged vs. filters-exclude-all) and error copy: verbatim from `02-UI-SPEC.md` Copywriting Contract.
- `SkeletonRow` x3 while pending (`Children.tsx:105-111`).

### Pattern 12: Overlap detection (LOG-09 / D-23 / D-24 / D-25)

```typescript
// src/lib/entryOverlap.ts — pure; inclusive ranges; lexical string compare
export interface OverlapHit { entry: Entry; }
export function findOverlap(
  candidate: { id?: string; childId: string; startDate: string; endDate: string },
  existing: Entry[],
): Entry | null {
  for (const e of existing) {
    if (e.id === candidate.id) continue;                 // editing itself
    if (e.childId !== candidate.childId) continue;        // same child only (D-24)
    if (candidate.startDate <= e.endDate && e.startDate <= candidate.endDate) return e;  // inclusive overlap
  }
  return null;
}
```

- Runs in `EntryForm` submit handler **after** `entryInput` parse + `validateEntryDates` pass, **before** the mutation, on both create and edit (D-25).
- `existing` = `useEntries().data ?? []` — the already-loaded list. No PocketBase query. (The `additional_context` question about "PocketBase filter syntax for date-range overlap" is moot — D-25 makes it a client check.)
- On a hit: open the `Dialog` (D-23) with the clashing parent's display name, child name, and formatted date range (`02-UI-SPEC.md:158`). "Save anyway" (primary/accent — **not** destructive, `02-UI-SPEC.md:127`) runs the mutation; "Go back" closes and leaves the form.
- Edge: if the loaded list is somehow stale (another device just added an episode), the overlap check can miss — acceptable for a two-person household; the server has no constraint and D-25 accepts this.

### Pattern 13: Quick-log (LOG-10 / D-13 / D-14)

- `src/platform/prefs.ts` — new module in the `platform/` seam (currently only `env.ts` there `[VERIFIED: src/platform/ listing]`). Wrap `localStorage` get/set in `try/catch` (Safari private mode throws on write; the value is optional anyway).

```typescript
const CHILD_KEY = 'careshift.lastChildId';
const PARENT_KEY = 'careshift.lastParentId';
export function getLastUsed(): { childId: string | null; parentId: string | null } { /* try/catch localStorage.getItem */ }
export function setLastUsed(childId: string, parentId: string): void { /* try/catch localStorage.setItem */ }
```

- Overview: a primary `Button` "Log sick day" → `navigate('/log')`. On `/log` create mode, read `getLastUsed()`; pre-select the chip if that child id is still in the **active** children list (ignore if archived/deleted — D-14 "never authoritative"); pre-select the parent segment; default both dates to `todayYmd()` (end empty).
- On a successful create, `setLastUsed(childId, parentId)` and `navigate('/log?id=' + newId, { replace: true, state: { justSaved: true } })` → edit mode with the "Sick day saved…" success banner (`02-UI-SPEC.md:165`; mirrors Phase 1 "Password updated" banner). Read the flag via `useLocation().state`.
- The "two taps" are: tap "Log sick day" (tap 1) → tap "Save sick day" (tap 2). Everything else is pre-filled.

### Pattern 14: `StatusSheet` — the one new interaction component (D-20 / DOC-03)

**Source:** model on `src/components/Dialog.tsx:1-130` (read this session) — same `createPortal(…, document.body)`, backdrop mousedown-to-close, `Escape` handler, focus-trap `handleKeyDown`, body-scroll-lock `useEffect`, opener-focus-restore.
**Deltas:** panel anchored to the bottom edge (`translateY(100%)` slide-up, suppressed under `prefers-reduced-motion`); two `<fieldset>` groups, each `<legend>` + three 44px native `<input type="radio">` rows (`accent-color: var(--color-accent)`); footer full-width "Done" secondary button + top-right `X` (`aria-label="Close"`, reuse the `Close` glyph `[VERIFIED: src/components/icons/index.tsx:75-81]`).
- Opened from the history row's badge meta-row (a single `<button aria-label="Update status for {child}, {range}">` wrapping both badges — distinct tap zone from the row body which opens `/log?id=` — `02-UI-SPEC.md:248`).
- Each radio change fires `edit.mutate({ id, patch: { noteStatus } })` optimistically; on error revert the control and show the inline "Couldn't update the status…" copy; sheet stays open until "Done" (`02-UI-SPEC.md:366`).
- Same `StatusSheet` radio groups are embedded (not as a sheet, just the two `<fieldset>`s) in `EntryForm` edit mode (D-19) — factor the radio-group pair into a shared sub-component.

### Anti-Patterns to Avoid

- **`new Date("2026-01-01")` anywhere near a `YYYY-MM-DD` value** — parsed as UTC midnight; any local formatting shifts the day and corrupts the year bucket exactly at the boundary this app exists to get right (Pitfall 2). Phase 1 built `todayYmd`/`isValidYmd`/`bornLine` specifically to avoid this.
- **Millisecond day math** `(end - start) / 86_400_000` on parsed local Dates — DST off-by-one (Pitfall 3). Use `Date.UTC(...)` from split integers.
- **Summing range lengths for the quota** — that's Phase 3's job and it must count **distinct dates** (Pitfall 12 / D-06). This phase stores no `day_count` sum that Phase 3 would trust.
- **`expand`-ing the `child`/`parent` relations** — pulls SDK collection metadata across the `src/api/` boundary (D-04). Resolve names from `useChildren` / `useParents` in the component.
- **A `pattern` regex on the status text columns / a `select` field** — makes a future 4th status a migration (D-03).
- **Importing `pocketbase` in `entries.ts`** — `eslint.config.js:29-40` blocks it; import `pb` from `./client`.
- **A bare `15` or `35` literal** — `src/guards/noLimitLiterals.test.ts:17` fails the build. If the entry form ever needs a numeric bound of 15 or 35 (it doesn't), write it as arithmetic with a comment like `ids.ts:17` does (`3 * 5`).
- **A second `usedDays`-style derivation in this phase** — Phase 3 owns quota math; Phase 2 only stores clean rows.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Modal / focus-trap / scroll-lock for the overlap + delete dialogs | A new modal | `src/components/Dialog.tsx` as-is (`Children.tsx:192` shows the call) | Focus trap, `Escape`, backdrop-close, opener-restore all already handled and tested |
| Bottom sheet plumbing | Portal/backdrop/focus from scratch | Copy `Dialog.tsx`'s portal + `handleKeyDown` + `useEffect` scroll-lock, restyle the panel | Only the panel position + content differ; the a11y machinery is identical |
| Calendar-date validity ("is 2026-02-29 real") | Month-length tables | `isValidYmd` / `ymd` from `src/schemas/date.ts` | Already a `Date.UTC` round-trip, already tested |
| "Today" as a date string | `new Date().toISOString().slice(0,10)` | `todayYmd()` from `src/api/dates.ts` | The ISO slice reads UTC and is the exact bug to avoid |
| Record→DTO mapping, `""`→`null`, date-prefix strip | New mapping code | `str` / `nullableYmd` in `src/api/map.ts` (add `mapEntryRecord` beside them) | One translation point (D-04) |
| Idempotent create / retry recovery | New retry logic | The `newRecordId()` + `catch(isDuplicateId) → getOne` pattern in `children.ts:53-62` | Verified against the live instance in Phase 1 (`deploy/README.md`) |
| List row layout, skeleton, error card | New list UI | `ListRow`, `SkeletonRow`, `ErrorCard` (`Children.tsx` uses all three) | UI-SPEC reuses them explicitly |
| "Failed refetch must not blank the list" logic | Ad-hoc `isError` branching | `childrenView()` from `src/lib/childrenViewState.ts` (generic input) | Pure, tested, exactly the history-list need |
| Deterministic cross-device list order | `Array.sort` by date only | Server sort `-start_date,id` (id tiebreaker) — mirrors `children.ts:15` | Two phones must render the same order |
| Date library | Add `date-fns` | `.split('-')` + `Date.UTC` (Patterns 7–9) | Every op is one line; Phase 1 set this precedent; GDPR minimal-deps |

**Key insight:** This phase adds essentially no new *kinds* of problem. Every hard part (dates, idempotency, DTO boundary, modals, list view-state, deterministic sort) was already solved in Phase 1 and the solution is on disk. The net-new code is one migration, one bottom sheet, and ~5 tiny pure functions.

## Runtime State Inventory

Phase 2 is **additive** (a new collection, new files) — not a rename/refactor/migration of existing runtime state. For completeness against the five categories:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | None — `entries` is a brand-new collection; no existing rows anywhere reference an "entry" concept. The local `pb_data/` is gitignored throwaway. | None |
| Live service config | The `entries` collection does not exist on the deployed (future) VPS PocketBase yet; it will be created by the migration on next `pocketbase serve` / container start. PocketBase CORS `--origins` already allows the Pages origin (01-03-SUMMARY Integration Points). | Migration file only |
| OS-registered state | None. | None |
| Secrets / env vars | None new. `VITE_PB_URL` unchanged (`src/platform/env.ts:49`). No new env var. | None |
| Build artifacts | None. No package added, so no lockfile / `node_modules` change. `dist/` rebuilt by CI as normal. | None |

**New client-side state introduced:** `localStorage` keys `careshift.lastChildId` / `careshift.lastParentId` (D-14). Non-authoritative, per-device, safe to clear. Documented here so Phase 4's offline work and any future "sign out clears local data" task knows they exist.

## Common Pitfalls

### Pitfall 1: A range that crosses 31 December counted into one year
**What goes wrong:** `28 Dec 2026 – 3 Jan 2027` stored as one row, bucketed by `start_date`'s year; 2027's quota is understated.
**Why it happens:** Range treated as the unit of accounting.
**How to avoid:** LOG-05 / D-12 forbids the range at entry (Pattern 7). Because cross-year ranges cannot exist, Phase 3's year scoping stays a plain `start_date` year check. Test fixture: `validateEntryDates('2026-12-30','2027-01-02', …)` must return `{ code: 'cross_year' }`.
**Warning signs:** any `entry.year` derived from `start_date` without the guarantee that `end_date` is the same year.

### Pitfall 2: `new Date()` on a `YYYY-MM-DD` string shifts the day
**What goes wrong:** `new Date('2026-01-01')` → UTC midnight → rendered in Germany as `2025-12-31 23:00` → day (and year) moves.
**Why it happens:** JS has no date-only type; ORMs/JSON default to datetime; dev machine TZ == browser TZ hides it.
**How to avoid:** Never construct a `Date` from a stored date string. Format by `.split('-')` (Pattern 9). For arithmetic use `Date.UTC(y, m-1, d)` from split integers (Pattern 8). Every date helper ships with a `*.test.ts` that also runs under `npm run test:tz` (`TZ=America/Los_Angeles`).
**Warning signs:** `.toISOString().slice(0,10)`, `new Date(entry.startDate)`, off-by-one only for late-Dec / early-Jan dates.

### Pitfall 3: DST off-by-one in the day count
**What goes wrong:** `(end - start) / 86_400_000` returns a fraction or is off by one across 29 Mar 2026 (23h day) / 25 Oct 2026 (25h day); or a single-day range without `+ 1` counts as 0.
**How to avoid:** `Date.UTC` (no DST) + `Math.round(...) + 1` (Pattern 8). Fixtures for both 2026 transitions and the single-day case (STATE.md Blockers explicitly calls these out for Phase 3 — build the primitive correctly now).

### Pitfall 4: Relation field object rejected by the v0.40.1 JS migration
**What goes wrong:** The plain `{ type: 'relation', collectionId, … }` object form may not be accepted the way `{ type: 'date', … }` is; the migration fails or silently drops the field.
**How to avoid:** The planner adds an explicit verification step: run the migration against local PocketBase, `GET /api/collections/entries` as superuser, confirm `child`/`parent` fields exist with `type: "relation"` and the right `collectionId`, and that an unauth create → 400 / unauth delete now → 200-with-empty or 403 semantics match expectation. Fallback: `new RelationField({...})` constructor (`pb_data/types.d.ts:551`). This mirrors how Phase 1 verified the duplicate-id shape against the live instance before depending on it.
**Warning signs:** `pocketbase migrate` output not mentioning the new collection; `child` coming back as a plain string field.

### Pitfall 5: Overlap check misses the cross-parent case (or blocks instead of warns)
**What goes wrong:** Checking only same-parent+same-child misses "the other parent already logged this day" (D-24); or the overlap hard-blocks the save, defeating backfill and legitimate double-illness logging.
**How to avoid:** Scope to **same child, any parent** (Pattern 12); it is a **warning** with "Save anyway" (D-23, LOG-09 note "overlap is a warning, not a block"). Exclude the entry being edited by `id`.

### Pitfall 6: `staleTime` / cache interaction hides a just-saved episode from the edit view
**What goes wrong:** Quick-log saves, navigates to `/log?id=<new>`, but `useEntries().data` hasn't refetched yet so the new id isn't in the list → edit form can't find it.
**How to avoid:** `createEntry` returns the mapped `Entry`; the mutation `onSuccess` can `queryClient.setQueryData(['entries'], old => [created, ...old])` in addition to invalidating, so the edit view finds it immediately. Or have `Log.tsx` fall back to a direct `getOne` when the id isn't in the list yet (cold-cache deep-link case the UI-SPEC hand-waves). Recommend the `setQueryData` prepend — cheap and also makes the History list update feel instant.

### Pitfall 7: `noLimitLiterals` / `migrationRules` guards fail the build
**What goes wrong:** A `15`/`35` literal sneaks into entry-form code; or the `entries` migration leaves a rule key implicit.
**How to avoid:** `migrationRules.test.ts:56-71` iterates **every** `new Collection(` migration — `entries` is auto-covered; just assign all five keys literally (Pattern 1). Add `'1756400900_create_entries.js'` to the `arrayContaining` canary at `migrationRules.test.ts:47-53` for explicitness (optional). The `users`-collection lock guard (`migrationRules.test.ts:89-136`) only inspects migrations that call `findCollectionByNameOrId('users')` — the `entries` migration doesn't, so **no extension of the Phase 1 users guard is needed** (answers the `additional_context` question).

## Code Examples

All patterns above include code. Additional small ones:

### Resolving a relation id to a display name in a history row
```tsx
// History.tsx — children + parents already loaded, no expand
const { data: children = [] } = useChildren();
const { data: parents = [] } = useParents();          // new: thin wrapper over config.ts listParents
const childName  = children.find(c => c.id === entry.childId)?.name ?? 'Unknown child';
const parentName = parents.find(p => p.id === entry.parentId)?.displayName ?? 'Unknown';
```

### `listParents` already exists — just wrap it
`[VERIFIED: src/api/config.ts:11-14]` — quote: `export async function listParents(): Promise<Parent[]> { const page = await pb.collection('parents').getList(1, 10, { sort: 'created,id' }); return page.items.map(mapParentRecord); }` — add `src/hooks/useParents.ts` (`useQuery(['parents'], listParents)`, long `staleTime` — parents never change in this phase).

### navItems insertion (D-15)
`[VERIFIED: src/routes/navItems.ts:22-26]` current array:
```
{ to: '/', label: 'Overview', Icon: OverviewIcon, end: true },
{ to: '/children', label: 'Children', Icon: ChildrenIcon },
{ to: '/settings', label: 'Settings', Icon: SettingsIcon },
```
becomes Overview · History · Children · Settings — insert `{ to: '/history', label: 'History', Icon: HistoryIcon }` at index 1.

### Route registration
`[VERIFIED: src/App.tsx:42-48]` add inside the `RequireSession` children array: `{ path: '/log', element: <Log /> }` and `{ path: '/history', element: <History /> }`.

## State of the Art

| Old Approach (in older research docs) | Current Approach (this repo) | Impact |
|--------------------------------------|------------------------------|--------|
| `.planning/research/ARCHITECTURE.md`: "one thin JSON API service + Hono + SQLite", `summary` endpoint, server-side aggregation, SQLite `GENERATED ALWAYS AS` columns for `day_count`/`year` | Self-hosted PocketBase, no server code; all logic client-side; **no generated columns** (PocketBase doesn't expose them) — derive `day_count`/`year` | The ARCHITECTURE.md `entries` SQL sketch (lines 142-150) is directionally right for *columns* but its `CHECK` constraints and generated columns don't translate — enforce in zod + client instead |
| `.planning/research/STACK.md` + CLAUDE.md TL;DR: `date-fns 4.x` for date math; `@tanstack/react-query-persist-client` + `idb-keyval` for offline | Phase 1 shipped pure-string date code and a plain `QueryClient`; persistence deferred to Phase 4 | Don't add `date-fns` or the persist packages this phase |
| CLAUDE.md: TypeScript 5.9 / 7.0 | repo is on `typescript@~6.0.2` (`package.json:36`) | cosmetic doc drift; no action |
| CLAUDE.md: routing "TanStack Router 1.x (or React Router 7)" | `react-router-dom@7.18.3` chosen (STATE.md) | use `react-router-dom` APIs (`useSearchParams`, `useNavigate`, `useLocation`) |

**Deprecated/outdated in context:** the ARCHITECTURE.md and STACK.md files predate the Appwrite→PocketBase decision (STATE.md, 2026-08-28) and the local-first decision; treat their server/BaaS specifics as superseded, their *patterns* (layering, counts-on-read, offline-viewing-only, overlap warning, year-scoping) as still authoritative.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The plain-object `{ type: 'relation', collectionId, cascadeDelete, maxSelect, minSelect }` field form works in a PocketBase v0.40.1 JS migration (the interface is verified; the plain-object acceptance for `relation` specifically is not — Phase 1 only used text/date/autodate/number). | Pattern 1, Pitfall 4 | Migration fails or field type wrong → planner's live-verify step catches it; fallback is the `new RelationField({...})` constructor. Low risk, contained. |
| A2 | A `date`-typed PocketBase column accepts a bare `"YYYY-MM-DD"` string on write and `map.ts` `nullableYmd` strips the returned `"… 00:00:00.000Z"` back — same as `children.birth_date`. | Pattern 1, Pattern 3 | If `date` write coercion differs for a *required* field vs the optional `birth_date`, the create call could 400. Mitigation: could use `text` columns for `start_date`/`end_date` too (pure string, zod-enforced) and lose only Admin-UI date pickers + native date sorting. Planner should decide `date` vs `text` and verify against the live instance. |
| A3 | Storing `note_status`/`submission_status` as `text` (no `pattern`) rather than `select` is the right read of D-02+D-03. D-02 says "text fields constrained to their three enum values"; D-03's rationale ("a future 4th state is not a migration") points to zod-only enforcement. | Pattern 1, Pattern 5 | If the user actually wants DB-level constraint, add a `pattern` or `select` — but that reintroduces the migration-for-4th-state cost D-03 rejects. Flag for discuss-phase / planner confirmation. |
| A4 | No `day_count` / `year` helper columns (derive both). D-06 leaves this to the planner/researcher; recommending "no". | Pattern 1, Summary | If Phase 3's history/overview queries turn out to need server-side year filtering for performance, a `year` column could be added later (D-06 says reversible/additive). Two-person data volume makes client-side filtering fine. |
| A5 | `react-router-dom` v7 `useLocation().state` survives a `navigate(..., { replace: true, state })` for the quick-log success banner. | Pattern 13 | Standard RR7 behaviour; if not, use a transient query-param `?saved=1` stripped on first render. Trivial fallback. |
| A6 | The `entries` `deleteRule` granted to `@request.auth.id != ""` passes `migrationRules.test.ts` (which only checks the key is *assigned*, `\bdeleteRule\s*:` — `migrationRules.test.ts:63`). | Pattern 1 | Verified by reading the guard regex this session — quote: `const assigned = new RegExp(`\\b${key}\\s*:`).test(code);`. Very low risk. |

## Open Questions

1. **`date` vs `text` column type for `start_date` / `end_date`.**
   - What we know: `children.birth_date` uses `date` and the mapper already strips the datetime suffix. D-02 says "`start_date`/`end_date` are `YYYY-MM-DD` strings validated by the shared `ymd` zod schema".
   - What's unclear: whether a *required* `date` column round-trips a bare date string as cleanly as the optional `birth_date` does, and whether native date sorting (`-start_date`) behaves on the stored ISO datetime.
   - Recommendation: default to `date` (consistency + real sort), but the planner adds a live-instance verification task before building the list on it. If it's fiddly, switch both to `text` — zod is the real gate either way.

2. **Prepend-to-cache vs. refetch after create (Pitfall 6).**
   - Recommendation: `queryClient.setQueryData(['entries'], old => [created, ...old])` in the mutation `onSuccess` *and* invalidate. Makes quick-log's navigate-to-edit and the history list feel instant. Planner's call whether to also handle the cold-cache deep-link with a `getOne` fallback in `Log.tsx`.

3. **Status column constraint level (A3).** Confirm with the planner/discuss that zod-only enum enforcement (no DB `pattern`/`select`) is the intended reading of D-02+D-03.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| local PocketBase binary | running the `entries` migration + live verification | ✓ | `pocketbase version 0.40.1` `[VERIFIED: ./pocketbase --version this session]` | — |
| Node + npm | build/test | ✓ | (Phase 1 baseline) | — |
| `vitest` / `cross-env` | `npm test`, `npm run test:tz` | ✓ | 4.1.x / 10.1.x `[VERIFIED: package.json]` | — |
| deployed VPS PocketBase | end-to-end two-phone verification of LOG-* | ✗ | — | Deferred to the Phase 1 follow-up infra plan (STATE.md Blockers); Phase 2 continues local-first per `additional_context` |

**Missing dependencies with no fallback:** none block Phase 2 development.
**Missing dependencies with fallback:** two-phone cross-device proof — deferred to the infra plan, exactly as Phase 1's ACCT-03 proof was (01-03-SUMMARY D7).

## Validation Architecture

`workflow.nyquist_validation` is `false` in `.planning/config.json` `[VERIFIED: .planning/config.json this session]` — section omitted. Note nonetheless: the repo has a strong `vitest` convention with co-located `*.test.ts`, source-scan **guard** tests under `src/guards/`, and a mandatory `npm run test:tz` run for any date code (CONTEXT Claude's Discretion). Every pure helper this phase adds (`entryDates`, `entryDisplay`, `dayCount`, `entryOverlap`) must ship with a co-located test, and the date/format ones must be in the `test:tz` run. `src/api/entries.ts` gets a `entries.test.ts` mirroring `children.test.ts:1-148` (mock `./client` + `./ids` via `vi.hoisted`/`vi.mock`, assert idempotent-create-then-read, abort-swallow, enum defaults, patch field mapping).

## Security Domain

`security_enforcement: true`, `security_asvs_level: 1`, `security_block_on: high` `[VERIFIED: .planning/config.json this session]`. This phase creates the collection that holds the **GDPR Art. 9 special-category health data** (sick-day records per child) — the access-control surface matters.

### Applicable ASVS L1 Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V1/V4 Access Control | **yes** | `entries` collection: all five rules = `@request.auth.id != ""` (list/view/create/update) and `deleteRule` the same (delete is a product requirement here, LOG-07). Deny-by-default is PocketBase's behaviour for an unset rule *only for superuser-restriction* — an *unset* data rule is public, hence `migrationRules.test.ts` forcing explicit assignment. Verify live: unauth `GET/POST/PATCH/DELETE` on `entries` all rejected. |
| V5 Input Validation | **yes** | `src/schemas/entry.ts` (zod): `ymd` for dates (regex + real-calendar-date refine), `z.enum` for both status fields, `z.string().min(1)` for relation ids, `comment` length-bounded. `.parse()` in `src/api/entries.ts` before every SDK call (`children.ts:44` precedent). |
| V7 Error Handling | yes | `src/api/errors.ts` predicates (`isAborted`, `isDuplicateId`, `isUnauthorized`) — reuse; never surface raw `ClientResponseError` to the UI (D-04). 401 → global handler signs out (`queryClient.ts:14-18`). |
| V8 Data Protection | **yes** | `noThirdPartyAssets` guard must stay green — no analytics/CDN/font egress can be added while building the new screens (child health data). `StatusSheet`/`HistoryIcon` hand-authored. |
| V2 Authentication / V3 Session / V6 Cryptography | no | No change — Phase 1 owns auth; this phase adds no login, token, or crypto surface. |

### Threat Patterns for this phase

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Unset collection rule → public read/write of child health data | Information Disclosure / Tampering | All five rules assigned explicitly; `migrationRules.test.ts` fails the build otherwise; live-verify unauth requests are rejected |
| Malicious/buggy client writes an out-of-enum `note_status` or a cross-year range | Tampering | zod `.parse()` at the api seam; there is no server middleware, so the client-side schema + the single-shared-account trust boundary are the control. Acceptable per project scope (single household, one shared login) — documented, not a finding |
| Client-supplied `day_count` trusted into quota math | Tampering | Not stored (A4); Phase 3 counts distinct dates from `start_date`/`end_date` only (D-06) |
| Retried create → duplicate episode → inflated count | (integrity) | Client-generated 15-char id as idempotency key; `catch(isDuplicateId) → getOne` (D-05, Pitfall 11) |
| Relation `cascadeDelete` deletes episodes when a child/parent row is removed | (availability/integrity) | `cascadeDelete: false`; children are soft-archived (`deleteRule: null`) and parents never deleted anyway |
| New `localStorage` prefs leak across accounts on a shared device | Information Disclosure (minor) | Only stores child/parent **ids** (not names/health data); single shared household account; acceptable. A future "sign out clears local data" task should also clear `careshift.last*`. |

No `high`-severity items expected; the collection-rules verification is the one that must be proven live before the phase is considered done.

## Sources

### Primary (HIGH confidence — read this session)
- `src/api/children.ts`, `src/api/map.ts`, `src/api/types.ts`, `src/api/dates.ts`, `src/api/errors.ts`, `src/api/ids.ts`, `src/api/config.ts`, `src/api/client.ts` — the api-seam pattern `entries.ts` copies
- `src/schemas/child.ts`, `src/schemas/date.ts` — the zod pattern `entry.ts` copies
- `src/hooks/useChildren.ts` — the hook `useEntries.ts` copies
- `src/lib/childDisplay.ts`, `src/lib/childrenViewState.ts` — pure-helper + view-state patterns
- `src/routes/Children.tsx`, `src/components/ChildForm.tsx`, `src/components/Dialog.tsx`, `src/components/ListRow.tsx`, `src/components/Input.tsx`, `src/components/icons/index.tsx` — UI patterns to reuse
- `src/routes/navItems.ts`, `src/App.tsx`, `src/routes/Overview.tsx`, `src/platform/env.ts`, `src/lib/queryClient.ts`, `src/styles/tokens.css`, `eslint.config.js`, `package.json`
- `pb_migrations/1756400100_create_children.js`, `1756400200_create_parents.js`, `1756400300_create_year_configs.js`, `1756400400_seed_parents.js`, `1756400500_seed_year_config_2026.js`, `1756400600_lock_users_collection.js`
- `src/guards/migrationRules.test.ts`, `noLimitLiterals.test.ts`, `noThirdPartyAssets.test.ts`, `childrenApiSurface.test.ts`, `childrenScreenState.test.ts`, `src/api/children.test.ts`
- `pb_data/types.d.ts:465-562, 11723-11976` — PocketBase field-type interfaces (`RelationField`, `SelectField`, `TextField`)
- `./pocketbase --version` → `0.40.1`
- `.planning/phases/02-.../02-CONTEXT.md`, `02-UI-SPEC.md`, `02-DISCUSSION-LOG.md`; `.planning/REQUIREMENTS.md`, `.planning/PROJECT.md`, `.planning/STATE.md`, `.planning/config.json`; `.planning/phases/01-.../01-03-SUMMARY.md`
- `.planning/research/PITFALLS.md` (Pitfalls 1-3, 5-6, 11-13), `.planning/research/ARCHITECTURE.md` (`entries` sketch, year-scoping), `.planning/research/STACK.md`
- `gsd-tools query package-legitimacy check --ecosystem npm date-fns` → `OK`

### Secondary (MEDIUM confidence)
- PocketBase JS migrations / relation & select fields — training knowledge of the v0.2x–v0.40 API, cross-checked against the in-repo `pb_data/types.d.ts`. The plain-object `relation` field form (A1) is the one unverified spot; planner must live-verify.

### Tertiary (LOW confidence)
- None material. `date-fns` version (`4.4.0`) from `npm view` is not used (dependency not added).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new deps; every version read from `package.json` this session
- Architecture / patterns: HIGH — every pattern is a named existing file, read this session, quoted verbatim
- Migration field shapes: MEDIUM — interface verified in `pb_data/types.d.ts`; the plain-object `relation` acceptance in a v0.40.1 JS migration is the single ASSUMED item (A1), with a concrete fallback and a planner verification step
- Pitfalls: HIGH — drawn from the repo's own `PITFALLS.md` and the Phase 1 code that already defends against them
- Security: HIGH — the control (explicit collection rules + zod at the seam) is the exact Phase 1 pattern; ASVS L1 mapping is straightforward

**Research date:** 2026-09-02
**Valid until:** ~2026-10-02 for the codebase patterns (stable); the PocketBase relation-field detail should be confirmed at plan-execution time regardless of date.
