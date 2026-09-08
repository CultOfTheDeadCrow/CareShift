# Phase 3: Quota Overview, Limits & Alerts - Context

**Gathered:** 2026-09-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 3 delivers the reason the app exists: a per-year, **derived-on-read** view of
how many Kinderkrankentage each parent has used and has left — per child against the
per-child limit, and in total against the per-parent overall cap — plus the in-app
warnings that fire before a parent runs out or before paperwork slips.

**In scope:**
- The counting engine: one pure function `usedDays(parentId, childId, year)` counting
  **distinct `YYYY-MM-DD` dates** across that parent+child's episodes whose date falls
  in `year` (inclusive endpoints), with `remaining = max(0, limit - used)`. Derived on
  every read — no stored counters, no annual reset job. Lives in `src/lib/` as a pure
  module with a co-located test, run green under `TZ=America/Los_Angeles` from day one.
- The Overview screen becomes the real quota view (QUOTA-01..07): a **card per child**
  with the two parents' `used / limit` inside, a separate **overall-cap** card with each
  parent's total against the per-parent cap, and a **year switcher** at the top.
- **Near-limit and over states** (ALERT-01, ALERT-02): a cell/card is flagged when a
  parent is `<= 3` days from a per-child limit or `<= 5` days from the per-parent cap;
  "at limit" and "over" are distinct states from "near".
- **Save-time over-limit warning** (QUOTA-07): saving an episode that pushes a parent
  over a per-child limit or the per-parent cap shows a clear warning and still saves.
  (Extends the Phase 2 `/log` save flow — a new gate alongside the existing overlap and
  cross-year gates.)
- **"Needs attention" list** (ALERT-03): a section below the grid on the Overview
  listing the viewed year's episodes whose doctor's-note is `pending` or whose
  submission is `not_submitted`; a row opens that episode in `/log` edit mode.
- **Limits configuration UI** (CONF-01..04): a "Yearly limits" section in the existing
  **Settings** screen — pick a year, edit the per-child limit and per-parent cap, with
  a "these are numbers you set, not legal advice" note. Also lets the two **parent
  display names** be renamed (so the grid reads with real names, not placeholders).
- Alerts are **in-app derived state recomputed on app open** (ALERT-04) — no push, no
  `alerts` table, no `shown` flag. Deleting or editing an episode clears a flag that no
  longer applies because there is nothing to clear — it is re-derived every render.

**Out of scope (later phases / v2):**
- Service worker, offline viewing, offline-disabled controls, install, update flow
  (Phase 4 — PWA-*).
- Year summary / export for the Krankenkasse (Phase 4 — EXP-*).
- Age-12 eligibility (stop counting from the 12th birthday, end-of-eligibility notice)
  (v2 — AGE-01..03).
- User-configurable alert thresholds (v2 — ALERT-05); v1 thresholds are fixed constants.
- "At this rate" projection from prior-year usage (v2 — INS-01).
- Web push for near-limit / missing-paperwork (v2 — NOTF-01).
- Single-parent limits (30/70) — the `year_configs` shape has no `singleParent` flag and
  this household is two-parent; not adding it now.
- Any change to `/log` beyond the new over-limit save gate; any change to `/history`
  beyond what the needs-attention rows need (they link into `/log`, not History).

</domain>

<decisions>
## Implementation Decisions

### The counting engine

- **D-01:** `usedDays` counts **distinct `YYYY-MM-DD` calendar dates**, never range
  lengths or a stored `day_count` sum. An episode is exploded into its inclusive
  `[start_date, end_date]` dates and each date is bucketed by **its own** four-character
  year prefix. Two overlapping episodes for the same parent+child count a shared date
  once. This is the same distinct-date primitive Phase 2 built for the history day-count
  (`src/lib/entryDates.ts` neighbourhood) — reuse or extract it, don't reimplement.
  — **Reversibility:** reversible — a pure function; no schema, no stored output.
- **D-02:** Date handling stays **string-only**, following `src/lib/entryDates.ts`: the
  year of a date is `value.slice(0, 4)`, date ordering is a lexical string compare, and
  **no `Date` object is ever constructed from a stored date string** (that is the
  timezone bug the Phase 1/2 pure-string helpers exist to avoid — PITFALLS 2). Exploding
  a range into dates uses calendar arithmetic that does not round-trip through a
  timezone-sensitive `Date` (a small pure day-incrementer, tested under a non-EU `TZ`).
- **D-03:** The engine takes the **already-loaded entries list** (from `useEntries`) plus
  the year and the `year_configs` numbers as inputs and returns a plain view-model
  (per child: `{ childId, perParent: { parentId, used, limit, state } }`, plus
  `capByParent: { parentId, used, cap, state }`). It performs **no fetching** — screens
  and hooks wire the data in. Quota math exists in exactly this one module; the UI only
  renders its output (PITFALLS 4 — never duplicate the math in the UI).
- **D-04:** `state` is a small enum derived by the engine, not the UI:
  `ok` | `near` | `at_limit` | `over`. Rule: `used > limit` → `over`; `used === limit`
  → `at_limit`; `remaining <= threshold` → `near` (using `<=`, never `===` — PITFALLS 4);
  else `ok`. `remaining` in the view-model is `max(0, limit - used)` and never renders
  negative; the "how far over" figure is a separate `over = max(0, used - limit)`.

### Near-limit thresholds (ALERT-01, ALERT-02)

- **D-05:** Thresholds are **fixed constants, not user-configurable** in v1 (ALERT-05 is
  v2): **`near` fires at `<= 3` days remaining against a per-child limit** and
  **`<= 5` days remaining against the per-parent cap**. The cap gets the wider window
  because it is the larger number and the slower-moving one. These two constants live in
  one named place in `src/lib/` (e.g. `QUOTA_NEAR_CHILD = 3`, `QUOTA_NEAR_PARENT = 5`) —
  they are threshold *offsets*, not limit literals, so they do not trip
  `noLimitLiterals.test.ts` (that guard bans bare `15` / `35`; confirm 3 and 5 are fine
  or add a scoped allowance).
  — **Reversibility:** reversible — two constants; changing them is a one-line edit.

### Overview screen — grid (QUOTA-01..04)

- **D-06:** The children × parents grid renders as **one card per active child**, each
  card listing the two parents as `Name  used / limit` rows, plus a **separate
  "Overall cap" card** at the end with each parent's total-days-used across all children
  as `Name  used / cap`. Chosen over a true 2-column table (too tight at 375px) and over
  a parent-primary segmented view (hides the side-by-side comparison that drives "who
  claims this one"). Archived children with episodes in the viewed year still appear
  (their days count); the UI-phase decides how they are visually marked.
- **D-07:** A cell/row always shows **`used / limit`** as its primary figure — the grid
  never shows a standalone "remaining" number. The `near` / `at_limit` / `over` state
  (D-04) is a treatment on that row: `near` → a warning marker, `at_limit` → an "at
  limit" marker, `over` → an "over" treatment plus a `+N over` label. Exact visuals,
  colours and the archived-child mark are the Phase 3 UI-phase's (status-badge palette
  tokens were already flagged as needed — 02-CONTEXT deferred list).
- **D-08:** The engine and grid handle **any number of children** including zero — a
  household with no children yet shows an empty state pointing to the Children screen
  (the current Overview placeholder already links there).

### Year switching (QUOTA-05, QUOTA-06)

- **D-09:** A compact **year switcher sits at the top of the Overview** (and is mirrored
  in Settings › Yearly limits). It **defaults to today's calendar year** (`todayYmd().slice(0,4)`).
  Its selectable range is the **union** of: every year that has at least one episode,
  every year with a `year_configs` row, and the current year — sorted descending. The
  widget (prev/next arrows vs. native `<select>`) is the UI-phase's call.
- **D-10:** **Everything on the Overview follows the selected year** — the grid, the
  near-limit/over flags, and the needs-attention list all reflect the viewed year, all
  computed by the same `usedDays` call with a different `year` argument. Viewing 2025
  shows 2025's numbers, 2025's flags, and 2025's still-pending paperwork. Past years are
  read-only in effect (no new episodes backfill into a prior year — Phase 2 D-10) but
  are not specially suppressed. 1 January is a non-event: the new year simply has no
  episodes yet (PITFALLS 6).

### Over-limit save warning (QUOTA-07)

- **D-11:** Saving an episode from `/log` (create or edit) that would put a parent
  **over** a per-child limit or the per-parent cap for the affected year shows a
  **confirm dialog** — same pattern as the Phase 2 overlap dialog (`Dialog` component),
  primary action "Save anyway", never blocks. It runs as a **new gate alongside** the
  existing overlap and cross-year checks in the `/log` save flow; ordering relative to
  the overlap dialog is the planner's to sequence. Copy states which meter is exceeded
  and by how much, and carries no legal-advice / shaming framing (LOG-03, LOG-09
  prohibitions carry forward). The check reuses the engine (D-03) against the
  soon-to-be-saved entry folded into the loaded list.
  — **Reversibility:** reversible — an additive client-side gate, no schema.

### Needs-attention list (ALERT-03)

- **D-12:** A **"Needs attention" section on the Overview**, below the grid, lists the
  **viewed year's** episodes whose `note_status === 'pending'` **or**
  `submission_status === 'not_submitted'`. Each row identifies the child + date range and
  which gap it has; tapping it opens that episode in **`/log` edit mode** (`/log?id=…`,
  the Phase 2 detail-is-edit route — D-19). It has its own empty state ("nothing needs
  attention"). Not a separate screen, not a reuse of the History filter — quota gaps and
  paperwork gaps belong on one screen.
- **D-13:** The list is **purely derived** every render from the current entries + their
  status fields — no stored "resolved" flag, no dismissal. Editing an episode's status
  or deleting it removes it from the list on the next render automatically (PITFALLS 16).
  `not_needed` note status and `submitted` / `reimbursed` are not flagged.

### Limits & parents configuration (CONF-01..04)

- **D-14:** Configuration lives in the **existing Settings screen** (currently a
  placeholder) as a **"Yearly limits"** section: a year picker (same range rule as D-09),
  two number inputs (per-child limit, per-parent overall cap), a save action, and the
  verbatim "these are numbers you set, not legal advice" note (UI-phase finalises copy
  against the copywriting contract). No new nav item, no new route.
- **D-15:** Writes go through a **new `src/api/config.ts` surface** extending the
  existing read-only module: add `upsertYearConfig(year, { perChildLimit, perParentCap })`
  and `renameParent(parentId, displayName)`. `year_configs` `createRule` / `updateRule`
  are already authenticated-only; `deleteRule` is withheld (no delete of a year's limits
  from the app — correct, keeps history intact). A new `src/hooks/` wrapper mirrors
  `useParents` / `useEntries` (query + invalidating mutation).
  — **Reversibility:** reversible — additive API + hook, existing collections.
- **D-16:** **CONF-03 "a new year inherits the previous year's limits" is lazy.** When
  `getYearConfig(year)` returns `null`, the overview and the settings form compute/prefill
  against the **most recent prior year's `year_configs` row** and show a subtle note
  ("Showing 2026's limits — set 2027's in Settings"). A `year_configs` row for that year
  is written **only when the user saves** in Settings. No row is created as a side effect
  of viewing. This keeps "editing one year never touches another" (CONF-02) trivially
  true and avoids a two-device write race on first view.
  — **Reversibility:** reversible — the fallback is a read-time lookup; the first save
  still just inserts a row.
- **D-17:** **Parent display-name rename** rides along in the same Settings section (two
  text inputs for the two fixed parent rows — no add/remove, D-15 Phase 1 stands). This
  was floated in 01-CONTEXT D-15 as possibly landing with Phase 3 settings; it does. The
  grid, needs-attention rows, and `/log` parent selector all already resolve parent id →
  display name via `useParents`, so a rename propagates for free.

### Claude's Discretion

- Whether the distinct-date primitive is **extracted from** the Phase 2 day-count helper
  into a shared module or the day-count helper is refactored to call the new engine —
  planner decides; the observable rule (distinct `YYYY-MM-DD`, inclusive) is fixed.
- Exact view-model field names and module layout under `src/lib/` (a `quota/` folder vs.
  flat files), following the `entryDates.ts` / `entryDisplay.ts` precedent.
- The named home for the two threshold constants and whether `noLimitLiterals.test.ts`
  needs a scoped allowance for `3` / `5`.
- Whether the year switcher is prev/next arrows or a native `<select>`; the widget for
  the Settings year picker.
- Ordering of the over-limit save dialog relative to the existing overlap dialog in the
  `/log` flow.
- Whether "Needs attention" rows are sorted by date, by gap type, or oldest-first.
- The exact `upsertYearConfig` shape (findFirst-then-update vs. an idempotent create with
  duplicate-year recovery, mirroring `createChild` / `createEntry`).
- Fixture scope beyond the ROADMAP's non-negotiable set — but that set (year boundary,
  DST 29 Mar / 25 Oct 2026, non-EU `TZ`, overlap-counts-once, used = limit-1 / limit /
  limit+3, 2027-limits-row-leaves-2026-identical, under-per-child-but-over-cap) is the
  floor, not a menu.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project scope & decisions (authoritative)
- `.planning/PROJECT.md` — Constraints (pure static SPA, derive counts on read, dates as
  dates never timestamps, configurable limits stored per year, "the app does not give
  legal advice") and the Key Decisions table (warn-don't-block on over-limit, count
  every logged day as one, self-hosted PocketBase, frontend served from `pb_public/`).
- `.planning/REQUIREMENTS.md` — **QUOTA-01 … QUOTA-07**, **CONF-01 … CONF-04**,
  **ALERT-01 … ALERT-04** are the Phase 3 requirements. §"v2 Requirements" (AGE-01..03,
  ALERT-05, INS-01, NOTF-01) and §"Out of Scope" bound what must not be built.
- `.planning/ROADMAP.md` — Phase 3 section: the five success criteria, **and the
  extensive design notes** — `usedDays(parent, child, year)` as one pure function,
  distinct `YYYY-MM-DD` dates, inclusive endpoints, `remaining = max(0, limit - used)`,
  near-limit with `<=` not `===`, alerts as in-app derived state, and the
  **non-negotiable test-fixture list** (treat that list as a hard requirement).

### Locked upstream decisions this phase builds on
- `.planning/phases/01-shared-household-account/01-CONTEXT.md` — **D-14** (`year_configs`
  shape `{year unique, perChildLimit, perParentCap}`, seeded 2026 = 15/35, all limits UI
  is Phase 3), **D-15** (two fixed `parents` rows; rename could land with Phase 3
  settings — it does, D-17 here).
- `.planning/phases/02-sick-day-logging-paperwork/02-CONTEXT.md` — **D-01/D-02** (the
  `entries` column shapes the engine reads), **D-03** (status enum values
  `not_needed`/`pending`/`received`, `not_submitted`/`submitted`/`reimbursed` — the
  needs-attention filter keys off these), **D-06** (any stored `day_count`/`year` is a
  query convenience only — the engine still counts distinct dates), **D-10** (new
  episodes are current-year only → year scoping stays a plain year-prefix filter),
  **D-19** (`/log?id=…` is the detail-is-edit route the needs-attention rows link into),
  **D-23/D-24** (the overlap `Dialog` pattern the over-limit save warning mirrors).

### Codebase — read before implementing
- `src/api/config.ts` — the existing read surface (`listParents`, `getYearConfig`); Phase
  3 adds `upsertYearConfig` + `renameParent` here.
- `src/api/map.ts`, `src/api/types.ts` — `mapYearConfigRecord` / `YearConfig`,
  `mapParentRecord` / `Parent` already exist.
- `src/lib/entryDates.ts` (+ `.test.ts`) — the string-only, no-`Date`-from-string date
  rule pattern and the `npm run test:tz` convention the engine must follow.
- `src/lib/entryDisplay.ts`, `src/lib/entryOverlap.ts`, `src/lib/historyFilter.ts` — the
  pure-module + co-located-test precedent; the distinct-date / range logic to reuse or
  extract for `usedDays`.
- `src/hooks/useEntries.ts`, `src/hooks/useParents.ts` — the thin TanStack Query wrapper
  pattern (list query + invalidating mutations, `refetchOnWindowFocus` = the sync story);
  the new year-config hook mirrors these.
- `src/routes/Overview.tsx` — currently the placeholder + quick-log CTA; this phase makes
  it the real quota screen. Keep the quick-log CTA.
- `src/routes/Settings.tsx` — currently a placeholder; gains the "Yearly limits" +
  parent-rename section.
- `src/routes/Log.tsx` — the `/log` save flow (overlap + cross-year gates) the over-limit
  save warning slots into.
- `src/components/Dialog.tsx`, `ListRow.tsx`, `StatusBadge.tsx`, `Button.tsx`,
  `Input.tsx`, `ErrorCard.tsx` — reused for the grid cards, needs-attention rows, the
  over-limit dialog, and the Settings form.
- `src/guards/noLimitLiterals.test.ts` — bans bare `15` / `35` under `src/`; the engine,
  the grid, and the threshold constants must keep it green.
- `pb_migrations/1756400300_create_year_configs.js`,
  `1756400500_seed_year_config_2026.js` — the `year_configs` schema and where the only
  15/35 literals in the whole project live (in data, not code).

### Pitfalls this phase must design against
- `.planning/research/PITFALLS.md` — **Pitfall 1** (year-boundary: bucket each date by
  its own year, fixture from day one), **2** (date-only, non-EU `TZ`, no
  `.toISOString().slice(0,10)`), **4** (inclusive-range / `remaining` negative /
  threshold `===` vs `<=` / math duplicated in UI), **5** (year-scoped limits; editing a
  future year must not rewrite a past year), **6** (never store a counter; "reset" is a
  non-event), **12** (overlapping days counted once; count distinct dates not range
  length), **15** (alerts are in-app computed-on-open, push is not a channel), **16**
  (alerts re-evaluate after delete/edit/year-rollover — derive, never persist).

### Architecture — with the PocketBase caveat
- `.planning/research/ARCHITECTURE.md` — §"Year Scoping & Annual Reset" (cross-year
  disallowed → plain year filter; "reset" = no entries yet), §"Alerts/thresholds
  computed server-side inside the summary payload" — **adapt to client-side**: there is
  no custom server, PocketBase serves records and the engine runs in the client (the
  data volume is dozens of rows). **Ignore** the "one thin JSON API service + Hono"
  recommendation and any Supabase/Appwrite specifics (superseded by PocketBase).

### UI contract
- `.planning/phases/01-shared-household-account/01-UI-SPEC.md` and
  `.planning/phases/02-sick-day-logging-paperwork/02-UI-SPEC.md` — the design system to
  continue: spacing scale, 4 type sizes / 2 weights, the 60/30/10 colour model, the
  copywriting contract (calm, sentence-case, no exclamation marks, no legal framing),
  44px tap targets, 16px native inputs. Phase 3 needs its own UI-phase — the grid, the
  near/at-limit/over treatments, and status-adjacent colour tokens go beyond the current
  budget (flagged already in 02-CONTEXT deferred).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `getYearConfig(year)` and `listParents()` in `src/api/config.ts` — the read half is
  done; add the write half next to it.
- `mapYearConfigRecord` / `YearConfig`, `mapParentRecord` / `Parent` — DTOs already
  mapped in `src/api/map.ts` / `types.ts`.
- The `src/lib/*` pure-module + co-located `.test.ts` pattern (`entryDates`,
  `entryOverlap`, `entryDisplay`, `historyFilter`) — `usedDays` and the view-model
  builder follow it exactly, including `npm run test:tz`.
- `Dialog` (over-limit save warning), `ListRow` (needs-attention rows, grid rows),
  `StatusBadge` (near/at-limit/over treatment), `Input` + the `ChildForm` controlled-
  input + zod `safeParse` + inline-error + in-flight-label pattern (Settings form).
- `useEntries` / `useParents` — near-verbatim template for `useYearConfig` /
  `useYearConfigMutation`.

### Established Patterns
- **api/ seam:** only `src/api/*` touches the PocketBase SDK (`eslint no-restricted-imports`).
  The write calls go in `src/api/config.ts`, nowhere else.
- **No quota literals under `src/`:** `noLimitLiterals.test.ts` fails on a bare `15`/`35`.
  The engine must take the numbers from `year_configs` at runtime; the near thresholds
  (`3`, `5`) are offsets — verify the guard tolerates them.
- **Derive on read, deterministic order:** counts from entries + year; list sorts carry
  an id tiebreaker so both phones render identically.
- **Mutation error handling:** flags on the persistent TanStack mutation object; every
  form open/close/switch calls `.reset()` first.
- **`TZ=America/Los_Angeles` Vitest run** of all date logic from the first commit.
- **Component-test harness** now exists (`src/test/setup.ts`, jsdom, `*.flows.test.tsx`)
  — Phase 3's rendered flows (grid, year switch, needs-attention navigation, over-limit
  dialog, Settings save) can and should be covered there, not batched to a manual ledger.

### Integration Points
- `src/routes/Overview.tsx` — placeholder → real quota screen (keep the quick-log CTA).
- `src/routes/Settings.tsx` — placeholder → "Yearly limits" + parent rename.
- `src/routes/Log.tsx` — new over-limit save gate in the existing save flow.
- `src/api/config.ts` — `upsertYearConfig`, `renameParent`.
- New `src/lib/` quota engine module(s) + `src/hooks/useYearConfig.ts` (or similar).
- No new migration expected — `year_configs` and `parents` already exist with the right
  rules. Confirm `parents.updateRule` allows an authenticated display-name change.

</code_context>

<specifics>
## Specific Ideas

- Grid mock the user picked (card per child, overall-cap card last):
  ```
  ┌─ Mila ───────────────┐   ┌─ Overall cap ────────┐
  │ Anna   4 / 15        │   │ Anna   6 / 35        │
  │ Ben    2 / 15        │   │ Ben   11 / 35        │
  └──────────────────────┘   └──────────────────────┘
  ┌─ Jonas ──────────────┐
  │ Anna   1 / 15        │
  │ Ben    9 / 15  ⚠     │
  └──────────────────────┘
  ```
- Over states render as `17 / 15  +2 over`; at limit as `15 / 15  at limit`; near as
  `9 / 15  ⚠ near` — three visually distinct treatments.
- Unconfigured-year note wording is roughly "Showing 2026's limits — set 2027's in
  Settings" (UI-phase finalises).
- Needs-attention row → `/log?id=…` edit view, same landing as tapping a History row.

</specifics>

<deferred>
## Deferred Ideas

- **User-configurable alert thresholds** — v1 ships fixed `3` / `5`; ALERT-05 is v2.
- **Single-parent limits (30/70) and a `singleParent` flag on `year_configs`** — not
  this household; add only if a real need appears.
- **Age-12 eligibility** (stop counting from the 12th birthday, end-of-eligibility
  notice) — v2, AGE-01..03. The engine counts every in-year date regardless of the
  child's age for now.
- **"At this rate" projection** from prior-year usage — v2, INS-01.
- **Dismissible alerts** (keyed to threshold+value+year so they re-arm) — not needed
  while the whole overview is re-derived on open; revisit only if the flags become noise.
- **Auto-creating a `year_configs` row on first view of a new year** — rejected for the
  two-device write race (D-16 is lazy fallback + write-on-save).
- **Export / year summary** — Phase 4, EXP-01/02.

</deferred>

---

*Phase: 3-Quota Overview, Limits & Alerts*
*Context gathered: 2026-09-08*
