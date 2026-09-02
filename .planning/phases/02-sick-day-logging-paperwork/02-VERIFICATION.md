---
phase: 02-sick-day-logging-paperwork
verified: 2026-09-02T00:00:00Z
status: human_needed
score: 14/15 must-haves verified
behavior_unverified: 1
overrides_applied: 0
behavior_unverified_items:
  - truth: "A logged or edited episode propagates to the other parent's phone (SC1 tail clause)"
    test: "On two signed-in devices pointed at the same backend: log an episode on A, foreground B; edit a field on B, return to A; change a status on A, foreground B."
    expected: "Every change crosses to the other device after a focus refetch, with no manual reload."
    why_human: "Sync mechanism (refetchOnWindowFocus + refetchOnMount + staleTime 0 + invalidateQueries on every mutation) is wired in useEntries/useEntryMutations exactly as useChildren, but there is no deployed multi-device environment. Same deferral as Phase 1 truths 19-21."
prohibitions_flagged:
  - requirement_id: "LOG-03"
    plan: "02-01"
    verification: judgment
    llm_judge: pass_non_authoritative
    note: "EntryForm disclaimer explicitly states CareShift 'tracks days, it doesn't give legal or medical advice' and 'This may be stricter than your legal entitlement.' dayCountLabel renders only '<n> day(s)'. No phase string found that implies a legal entitlement or insurance guarantee. Human review recommended."
  - requirement_id: "LOG-09"
    plan: "02-02"
    verification: judgment
    llm_judge: pass_non_authoritative
    note: "Overlap dialog confirm is the PRIMARY variant labelled 'Save anyway'; body names the other parent/child/range and suggests (does not compel) editing the existing one. No days-used, guilt, or loss-aversion framing. Save is never disabled or blocked. Human review recommended."
  - requirement_id: "LOG-10"
    plan: "02-03"
    verification: judgment
    llm_judge: pass_non_authoritative
    note: "createPrefill in Log.tsx only pre-selects a cached child that is still in the ACTIVE list and a cached parent still among the two; otherwise yields undefined (no pre-selection). Pre-filled controls are rendered visible and changeable; nothing is auto-saved. Human review recommended."
human_verification:
  - test: "WINDOWS #5 — Log to History rendered flow: sign in, from /history open /log, choose a child and parent, set a first day, leave last day empty, save."
    expected: "The episode appears as the newest row on /history with a formatted date range and a '1 day' secondary line."
    why_human: "Rendered navigation + form + list flow; no React component-test harness in this repo by design."
  - test: "WINDOWS #6 — Cross-year no-request: in create mode enter first day 2026-12-20 and last day 2027-01-03."
    expected: "The cross-year message renders under the date block, Save stays inert, and the browser network panel shows no POST."
    why_human: "The 'no network request' assertion is a rendered-flow behaviour with no automated harness."
  - test: "WINDOWS #7 — Delete-failure dialog: with PocketBase stopped, open a saved episode and confirm Delete."
    expected: "The confirm dialog stays open and shows the delete-failure copy inside it; no success navigation."
    why_human: "Dialog-stays-open-on-error is a rendered interaction."
  - test: "WINDOWS #8 — Edit round-trip + overlap: edit child/parent/both dates/both statuses/note on a saved episode, save, reopen, confirm persistence; then log an overlapping episode for the same child under the other parent (primary-button warning names the other parent/child/range, still saves); a different child on the same dates shows no dialog."
    expected: "All edited fields persist; the overlap warning behaves as described; a different child does not warn."
    why_human: "Rendered dialog + network round-trip; no component-test harness."
  - test: "WINDOWS #9 — History filter + empty states: narrow by each of the three controls in turn; set filters that match nothing; delete every episode."
    expected: "List stays correct and newest-first under each filter; the no-match line plus a working Clear filters link appears; the never-logged empty state with its primary button appears when the household has no episodes."
    why_human: "Rendered filter/select/render wiring; the pure filter logic is unit-proven but the select-to-render path needs a browser."
  - test: "WINDOWS #10 — Inline status revert-on-failure: with PocketBase stopped, change a status from the bottom sheet."
    expected: "The radio and the row badge revert to the last saved value and the update-failure copy shows with the sheet still open."
    why_human: "Optimistic-then-revert reconciliation is rendered + network behaviour."
  - test: "WINDOWS #11 — Quick-log two-tap: from Overview tap 'Log sick day' with storage cleared (blank form, today's date), save, land on the edit view with the saved-confirmation banner; return to Overview, tap again and confirm the same child+parent are visibly pre-selected; archive that child and confirm no pre-selection."
    expected: "Exactly two taps to a saved sick day on the second use; visible pre-selection; archived cached child yields no pre-selection."
    why_human: "Rendered navigation + form flow and the two-tap count; no component-test harness."
  - test: "Cross-device propagation for episodes and statuses (SC1 tail clause) — see behavior_unverified_items."
    expected: "Changes on one device appear on the other after a focus refetch."
    why_human: "No deployed multi-device environment; deferred with the follow-up infra plan as in Phase 1."
  - test: "Flagged judgment-tier prohibitions LOG-03, LOG-09, LOG-10 — see prohibitions_flagged."
    expected: "Confirm no phase copy frames a figure as a legal entitlement/insurance guarantee (LOG-03); the overlap warning never shames or blocks (LOG-09); quick-log never silently assigns a child/parent (LOG-10)."
    why_human: "Judgment-tier prohibitions; LLM-judge verdict is non-authoritative."
  - test: "Visual / UI-SPEC copy pass on a 375px viewport: ChildChips, ParentSegmented, native date inputs at 16px (no iOS zoom), StatusBadge treatments, StatusSheet slide-up + reduced-motion, the verbatim Copywriting Contract strings across EntryForm / delete dialog / overlap dialog / History empty states / status sheet."
    expected: "Type at the four defined sizes only; 44px tap targets; sheet and dialogs trap focus, close on Escape/backdrop, restore opener focus; every contract string matches character-for-character."
    why_human: "Visual/interaction/copy judgement batched to end-of-phase per human_verify_mode."
---

# Phase 2: Sick-Day Logging & Paperwork Verification Report

**Phase Goal:** Either parent can record, correct and review every sick-day episode, along with where its doctor's note and insurance submission stand.
**Verified:** 2026-09-02
**Status:** human_needed
**Re-verification:** No — initial verification

> **Mode note.** The phase is `Mode: mvp` but the ROADMAP Goal line is not an "As a / I want to / so that" user story (the 02-01 plan flagged this and the planner did not invent one — identical to Phase 1). Verification is goal-backward against the five ROADMAP Success Criteria and the three plans' `must_haves`.

> **Local-first context (carried from Phase 1).** No public deployment exists yet; the backend is a local PocketBase v0.40.1. "Shows up on the other phone" (SC1 tail) is wired but not observable without two devices + a deployed backend — recorded as behavior-unverified, not a gap, matching Phase 1. This repo has no React component-test harness by design; rendered-UI behaviours are batched to `.planning/WINDOWS.md` #5–#11 for a human pass.

## User Flow Coverage (MVP)

| Flow step (from the 5 Success Criteria) | Expected | Evidence in codebase | Status |
|---|---|---|---|
| Log an episode: choose child, parent, first day, last day → one `entries` row | Row persists, renders on /history | `EntryForm` (ChildChips/ParentSegmented/native date inputs) → `Log.handleSubmit` → `useEntryMutations().add` → `createEntry` → `pb.collection('entries').create`; live probe round-trips a create/read/delete | ✓ VERIFIED (code + live probe); rendered flow → human (WINDOWS #5) |
| Single-day episode (empty last day) | `end_date == start_date`, "1 day" | `EntryForm` mirrors empty end onto start; `createEntry` `end_date: dto.endDate ?? dto.startDate`; `entryDisplay.dayCount`/`dayCountLabel` unit-tested | ✓ VERIFIED |
| Backfill a date earlier in the current year | Saves; another year refused | `validateEntryDates(..., { enforceCurrentYear: true })` — fake-timer unit cases | ✓ VERIFIED |
| Episode shows up on the other phone | Focus refetch propagates | `useEntries` refetchOnWindowFocus/refetchOnMount/staleTime 0; every mutation invalidates `['entries']` | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED (no multi-device env) |
| Two-tap quick-log from Overview, today + last-used prefill, land on edit | Overview CTA → prefilled form → Save → edit view + banner | `Overview` "Log sick day" → `/log`; `EntryForm` start defaults to `todayYmd()`; `Log.createPrefill` from `getLastUsed()` validated vs active lists; on save `setLastUsed` + `navigate('/log?id=', {replace, state:{justSaved}})` + `SAVED_NOTICE` banner | ✓ VERIFIED (wiring); rendered two-tap flow → human (WINDOWS #11) |
| Range crossing 31 December refused with split instruction, no request | Inline message, Save inert | `validateEntryDates` `cross_year` → `CROSS_YEAR` copy ("Log one ending 31 December and a new one starting 1 January"); `EntryForm` returns before `onSubmit` while `dateError` set | ✓ VERIFIED (logic); rendered no-request → human (WINDOWS #6) |
| Overlap with an existing episode for the same child warns first, still allows | Primary-confirm dialog, "Save anyway" proceeds | `findOverlap` (same child, any parent, inclusive, self-excluding) unit-tested; `Log` overlap `Dialog` with non-destructive confirm; `confirmOverlap` replays values | ✓ VERIFIED (logic); rendered → human (WINDOWS #8) |
| Any field of an episode editable | `/log?id=` pre-fills every field incl. both statuses; changed-keys-only patch | `Log` edit mode + `buildPatch`; `EntryForm` renders `StatusFields` in edit mode; `updateEntry` copies only supplied keys | ✓ VERIFIED |
| Episode can be deleted | Hard delete behind confirm dialog | `EntryForm` "Delete episode" → `Log` `Dialog` (destructive) → `remove.mutate` → `deleteEntry` → `pb.collection('entries').delete`; probe confirms `deleteRule` granted + 204/404 | ✓ VERIFIED (code + live probe); rendered failure path → human (WINDOWS #7) |
| History newest-first, filterable by child/parent/year | Server sort, no client re-sort, 3 always-visible selects | `entries.ts` `LIST_SORT='-start_date,id'`; `History` renders 3 `<select>`; `filterEntries`/`yearOptions` unit-tested + order-preservation assertion; `historyScreenState` guard fences `.sort(` | ✓ VERIFIED (logic); rendered → human (WINDOWS #9) |
| Both statuses (correct enum values) set/changed from detail AND history list | Edit form + inline bottom sheet, independent single-key patches | `NOTE_STATUS_VALUES`/`SUBMISSION_STATUS_VALUES` match SC wording; `StatusFields` in `EntryForm` edit; `StatusSheet` from row badge meta-row → `changeNote`/`changeSubmission` single-key `edit.mutate`; idempotent repeat-tap guard | ✓ VERIFIED (logic); rendered revert-on-failure → human (WINDOWS #10) |
| New episode carries a doctor's-note + submission status | Defaults applied server-side | `createEntry` writes `note_status: 'pending'`, `submission_status: 'not_submitted'` when omitted; unit-tested; migration columns present | ✓ VERIFIED |

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A parent creates an episode (child, parent, start, end) that persists as one `entries` row | ✓ VERIFIED | `createEntry` builds the snake_case body with a client id + duplicate-id recovery; migration `1756400900_create_entries.js`; live probe creates and reads back a record |
| 2 | Single-day episode via an empty last-day field (end mirrors start) | ✓ VERIFIED | `EntryForm` `effectiveEnd`; `createEntry` `end_date ?? start_date`; `entryDisplay.test.ts` "is 1 for a single day"; `entries.test.ts` "mirrors the start date into end_date" |
| 3 | Backfill earlier in the current year allowed; another year refused on create | ✓ VERIFIED | `validateEntryDates` rule 3 (`enforceCurrentYear`); `entryDates.test.ts` fake-timer cases; green under `test:tz` |
| 4 | A logged/edited episode propagates to the other parent's phone | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `useEntries` refetch-on-focus/mount + `invalidateQueries` on every mutation, mirrors `useChildren`; no deployed multi-device env — see human_verification |
| 5 | Two-tap quick-log from Overview: today + last-used prefill, lands on the edit view with a saved banner | ✓ VERIFIED | `Overview` CTA → `/log`; `EntryForm` today default; `Log.createPrefill` gated on active-children/parents; `setLastUsed` + replacing navigate + `SAVED_NOTICE`; rendered flow batched (WINDOWS #11) |
| 6 | A range crossing 31 December is refused inline with a split instruction and no request is sent | ✓ VERIFIED | `validateEntryDates` `cross_year`; `EntryForm` early-returns on `dateError`; `CROSS_YEAR` copy verbatim; `entryDates.test.ts`; no-request assertion batched (WINDOWS #6) |
| 7 | A same-child overlap warns first (primary confirm) and still lets the parent save | ✓ VERIFIED | `findOverlap` (same child, any parent, inclusive, self-excluding) — `entryOverlap.test.ts` 11 cases; `Log` overlap `Dialog` non-destructive; `entryFormState` guard asserts confirm is not destructive |
| 8 | Any field of an episode is editable from `/log?id=` incl. both statuses; only changed keys are patched | ✓ VERIFIED | `Log` edit mode + `buildPatch`; `EntryForm` renders `StatusFields` only in edit mode; `updateEntry` copies only defined keys; `entryFormState` guard asserts `edit.reset()` |
| 9 | An episode can be hard-deleted behind a confirm dialog | ✓ VERIFIED | `EntryForm` delete button → `Log` destructive `Dialog` → `deleteEntry`; live probe: authed DELETE → 204, follow-up GET → 404; `entriesApiSurface` guard fences the delete to `entries` |
| 10 | History is flat, newest-first, never client-re-sorted, filterable by child/parent/year | ✓ VERIFIED | `LIST_SORT='-start_date,id'`; `History` 3 `<select>`; `filterEntries`/`yearOptions` + order-preservation test; `historyScreenState` guard fences `.sort(` |
| 11 | Both paperwork statuses (SC5 enum values) set/changed from the detail form AND the history list, independently | ✓ VERIFIED | `NOTE_STATUS_VALUES`/`SUBMISSION_STATUS_VALUES` match SC; `StatusFields` (distinct radio names) in edit form; `StatusSheet` from row; `changeNote`/`changeSubmission` single-key patches + idempotent guard |
| 12 | A new episode is stored with `note_status='pending'`, `submission_status='not_submitted'`, applied server-side | ✓ VERIFIED | `createEntry` `DEFAULT_NOTE_STATUS`/`DEFAULT_SUBMISSION_STATUS`; `entries.test.ts` "writes the pending / not_submitted defaults"; statuses never accepted from the create form (`EntryForm` omits them in create mode) |
| 13 | `entries` collection exists with all five rules = the authed-user expression, `deleteRule` granted, unauth verbs refused | ✓ VERIFIED | Live `scripts/verify-entries-collection.sh` — ALL CHECKS PASSED (relations + cascadeDelete off, five rules, bare-date round-trip, unauth GET/POST/PATCH/DELETE refused, authed delete 204→404); `migrationRules` guard |
| 14 | History is the 2nd bottom-nav item (Overview · History · Children · Settings) | ✓ VERIFIED | `navItems.ts` order; `/history` + `/log` registered under `RequireSession` in `App.tsx` |
| 15 | The PocketBase SDK is touched only in `src/api/` for entries; no relation `expand`; guards green | ✓ VERIFIED | `entries.ts` imports `pb` from `./client`; `map.ts` reads `record.child`/`record.parent` as id strings; `npm run lint` clean; `entriesApiSurface` guard green |

**Score:** 14/15 truths verified (1 present, behavior-unverified — cross-device propagation, deferred with the infra plan as in Phase 1).

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `pb_migrations/1756400900_create_entries.js` | entries collection, 5 rules explicit, deleteRule granted | ✓ VERIFIED | All five rule keys literal; `deleteRule` = authed expr; relation/date/text columns + 2 indexes; live probe confirms |
| `scripts/verify-entries-collection.sh` | live probe of shape + rules + round-trip + lockout | ✓ VERIFIED | Re-run 2026-09-02 against local PocketBase → ALL CHECKS PASSED |
| `src/api/entries.ts` | listEntries/createEntry/updateEntry/deleteEntry only | ✓ VERIFIED | Exports exactly those four; idempotent create, abort-swallow list, `-start_date,id` sort |
| `src/schemas/entry.ts` | entryInput/entryPatch, both status enums, ymd both dates | ✓ VERIFIED | `ENTRY_COMMENT_MAX=2000` matches migration; enum values match SC5 |
| `src/hooks/useEntries.ts` | `['entries']` query + add/edit/remove | ✓ VERIFIED | Mirrors `useChildren`; `add` prepends to cache; re-exports DTO types for the D-04 layering |
| `src/lib/entryDisplay.ts` | dayCount/dayCountLabel/formatDateRange, Date.UTC pure | ✓ VERIFIED | Split-integer `Date.UTC`; green under `test:tz` incl. both 2026 DST dates |
| `src/lib/entryDates.ts` | validateEntryDates — fixed rule order, no Date from arg | ✓ VERIFIED | String-prefix comparisons only; header documents the contract; 11 unit cases |
| `src/lib/entryOverlap.ts` | findOverlap — inclusive, same-child any-parent, self-excluding | ✓ VERIFIED | Pure; takes the loaded list as an argument (no fetch); 11 unit cases |
| `src/lib/entryStatus.ts` | NOTE_OPTIONS/SUBMISSION_OPTIONS/statusTone | ✓ VERIFIED | Single source of order + labels; typed against the unions; 8 unit cases |
| `src/lib/historyFilter.ts` | filterEntries + yearOptions, order-preserving | ✓ VERIFIED | Year always narrows, sentinel child/parent; 10 cases incl. order-preservation |
| `src/platform/prefs.ts` | getLastUsed/setLastUsed, try/catch, ids only | ✓ VERIFIED | Every storage access wrapped; degrades to null/no-op; 6 cases incl. throwing storage |
| `src/components/EntryForm.tsx` | create + edit, verbatim copy, native inputs, zero-child state | ✓ VERIFIED (copy = human) | 364 lines; wires `validateEntryDates`, `StatusFields` (edit only), disclaimer, delete button |
| `src/components/StatusSheet.tsx` | bottom sheet copying Dialog machinery, body = StatusFields | ✓ VERIFIED | portal + Escape + Tab-trap + body-scroll lock + opener-focus restore; renders `StatusFields`, no own radios; reduced-motion CSS |
| `src/components/StatusFields.tsx` / `StatusBadge.tsx` | shared radio pair + dot/label badge | ✓ VERIFIED | Rows mapped from option arrays; distinct radio names; no raw status literal |
| `src/components/ChildChips.tsx` / `ParentSegmented.tsx` | selectors | ✓ VERIFIED | Substantive; token-only styling (review IN-01: `children` prop name — cosmetic) |
| `src/routes/Log.tsx` / `History.tsx` / `Overview.tsx` | create/edit/delete/overlap; filters + badges + sheet; quick-log CTA | ✓ VERIFIED | See truths 5–11 |
| `src/components/icons/index.tsx` `HistoryIcon` | hand-authored inline SVG | ✓ VERIFIED | Present; no icon package added; `noThirdPartyAssets` guard green |
| `src/guards/entriesApiSurface.test.ts` / `entryFormState.test.ts` / `historyScreenState.test.ts` | source-scan guards + canaries | ✓ VERIFIED | All present + passing; per-detector canaries |

### Key Link Verification

| From | To | Via | Status |
|------|----|----|--------|
| `src/routes/Log.tsx` | `src/hooks/useEntries.ts` | `useEntryMutations().add/edit/remove` on submit/delete | ✓ WIRED |
| `src/hooks/useEntries.ts` | `src/api/entries.ts` | queryFn `listEntries`, mutationFns `createEntry`/`updateEntry`/`deleteEntry` | ✓ WIRED |
| `src/api/entries.ts` | `pb_migrations/1756400900_create_entries.js` | `pb.collection('entries')` against the migrated collection | ✓ WIRED (live probe) |
| `src/components/EntryForm.tsx` | `src/lib/entryDates.ts` | `validateEntryDates` after parse, early-return on non-null | ✓ WIRED |
| `src/routes/Log.tsx` | `src/lib/entryOverlap.ts` | `findOverlap` against `useEntries().data` before mutate | ✓ WIRED |
| `src/routes/History.tsx` | `src/lib/historyFilter.ts` | `filterEntries` + `yearOptions` | ✓ WIRED |
| `src/routes/History.tsx` | `src/components/StatusSheet.tsx` | badge meta-row `<button>` opens the sheet; single-key `edit.mutate` | ✓ WIRED |
| `src/components/StatusSheet.tsx` | `src/components/StatusFields.tsx` | sheet body is the shared pair | ✓ WIRED |
| `src/routes/Overview.tsx` | `src/routes/Log.tsx` | `navigate('/log')` primary CTA | ✓ WIRED |
| `src/routes/Log.tsx` | `src/platform/prefs.ts` | `getLastUsed` pre-select, `setLastUsed` after create | ✓ WIRED |
| `src/routes/navItems.ts` / `src/App.tsx` | `/history` + `/log` | registered under `RequireSession` | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `History.tsx` list rows | `useEntries().data` | `listEntries()` → `pb.collection('entries').getList` → live PocketBase | Yes (query, mapped to `Entry`, server-sorted) | ✓ FLOWING |
| `Log.tsx` edit pre-fill | `useEntries().data.find(id)` | same query | Yes | ✓ FLOWING |
| History status badges / sheet | `effective(entry)` = cache row merged with optimistic override map | `edit.mutate` → `updateEntry` → PocketBase; success patches cache | Yes | ✓ FLOWING |
| `Overview.tsx` body copy | static placeholder | n/a — Phase 3 owns the days-used grid (D-14 / context) | n/a | ✓ EXPECTED |
| quick-log prefill | `getLastUsed()` | `localStorage` via `platform/prefs.ts`, validated vs loaded lists | Yes (ids only, non-authoritative) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Unit suite | `npx vitest run` | 25 files, 215 passed | ✓ PASS |
| TZ suite | `npm run test:tz` | 215 passed identical | ✓ PASS |
| Lint | `npm run lint` | exit 0, no output | ✓ PASS |
| Production build | `npm run build` | `tsc -b && vite build` OK, dist emitted | ✓ PASS |
| entries collection live probe | `bash scripts/verify-entries-collection.sh` (local PocketBase, freshly minted throwaway superuser) | ALL CHECKS PASSED (9 assertions) | ✓ PASS |
| Debt markers in phase source | `grep -nE 'TODO\|FIXME\|XXX\|HACK\|PLACEHOLDER'` over 19 phase files | none | ✓ PASS |
| Rendered flows (WINDOWS #5–#11) | — | no component-test harness by design | ? SKIP → human |

### Probe Execution

| Probe | Command | Result | Status |
|-------|---------|--------|--------|
| `scripts/verify-entries-collection.sh` | `bash scripts/verify-entries-collection.sh` against `pocketbase serve` on 127.0.0.1:8090 | exit 0 — "ALL CHECKS PASSED": entries exists; child/parent are relations → children/parents with cascadeDelete off; all five rules incl. deleteRule = `@request.auth.id != ""`; bare `YYYY-MM-DD` round-trips a required `date` column; unauth GET (0 rows / 404) + POST (400) + PATCH (404) + DELETE (404) all refused; authed delete 204 → GET 404 | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| LOG-01 | 02-01 | Log an episode: child, parent, start, end | ✓ SATISFIED | `createEntry` + `EntryForm` + live probe |
| LOG-02 | 02-01, 02-02 | Single-day = start==end (empty last day) | ✓ SATISFIED | end-mirror in `EntryForm` + `createEntry`; unit-tested |
| LOG-03 | 02-01 | Every calendar day in range counts as one | ✓ SATISFIED | `dayCount` inclusive Date.UTC; disclaimer copy; `test:tz` green |
| LOG-04 | 02-02 | Backfill past dates within the current year | ✓ SATISFIED | `validateEntryDates` `enforceCurrentYear` allows earlier-in-year; fake-timer tests |
| LOG-05 | 02-02 | Reject a range crossing a calendar-year boundary, tell user to split | ✓ SATISFIED | `cross_year` code + `CROSS_YEAR` copy; boundary + one-step-either-side unit cases |
| LOG-06 | 02-02 | Edit any field of a logged episode | ✓ SATISFIED | `Log` edit mode + `buildPatch` + `updateEntry`; `StatusFields` in edit |
| LOG-07 | 02-02 | Delete a logged episode | ✓ SATISFIED | `deleteEntry` + confirm `Dialog`; probe confirms `deleteRule` + 204/404 |
| LOG-08 | 02-01, 02-03 | History newest-first, filter by child/parent/year | ✓ SATISFIED | server sort + `filterEntries`/`yearOptions` + 3 selects + guard |
| LOG-09 | 02-02 | Warn on overlap for the same child before saving | ✓ SATISFIED | `findOverlap` + primary-confirm `Dialog`; still saveable |
| LOG-10 | 02-03 | Quick-log in two taps, default today + last-used, adjust afterward | ✓ SATISFIED (code) | `Overview` CTA + prefill + `setLastUsed` + replace-to-edit banner; rendered two-tap count → human |
| DOC-01 | 02-01, 02-02 | Doctor's-note status not needed/pending/received | ✓ SATISFIED | migration column + enum + `pending` default + `StatusFields` |
| DOC-02 | 02-01, 02-02 | Submission status not submitted/submitted/reimbursed | ✓ SATISFIED | migration column + enum + `not_submitted` default + `StatusFields` |
| DOC-03 | 02-02, 02-03 | Update either status from the detail and from the history list | ✓ SATISFIED | edit form `StatusFields` + inline `StatusSheet` single-key patches |

All 13 declared requirement IDs are covered by at least one plan's `requirements` frontmatter; no orphaned IDs for Phase 2 in REQUIREMENTS.md.

**Bookkeeping note (non-blocking):** `.planning/REQUIREMENTS.md` still marks LOG-04, LOG-05, LOG-06, LOG-07, LOG-09, LOG-10 and DOC-03 as `[ ]` / "Pending" in the checklist and the Traceability table, though the code implements them. The Traceability table should be updated to "Complete" for Phase 2 rows on ship.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/api/map.ts` | 62–63 | `str(record.note_status) as NoteStatus` — unchecked enum cast at the read boundary | ⚠️ Warning (from 02-REVIEW WR-01) | Free-text columns; a corrupt/admin-edited value flows through as a fake status and degrades quietly. Defensive-only (write path is zod-gated). Recommend validating against `NOTE_STATUS_VALUES` with a safe fallback. |
| `src/routes/Log.tsx` | 184–201 | `findOverlap` runs on every edit-form submit, not only when the range moved | ⚠️ Warning (from 02-REVIEW WR-02) | Deviates from D-25 ("an edit that moves dates into a clash"). A comment/status-only edit of a legitimately double-logged day re-opens the overlap dialog. Still non-blocking for the user (Save anyway proceeds). |
| `src/lib/entryOverlap.ts` | 37 | An entry with empty `startDate`/`endDate` matches every candidate | ⚠️ Warning (from 02-REVIEW WR-06) | `start_date`/`end_date` are `required: true` so defensive-only; a single malformed row would make every new episode for that child warn. Recommend `if (!entry.startDate || !entry.endDate) continue;`. |
| `scripts/verify-entries-collection.sh` | 91, 52–55 | Throwaway password literal; JSON bodies built by string interpolation; `trap cleanup` registered after user creation | ⚠️ Warning (from 02-REVIEW WR-03/WR-04) | Probe hygiene only — not shipped app code. An early failure between user-create and trap-register can orphan a weak-password `users` row. Recommend randomising the password and moving the trap. |
| `src/routes/History.tsx` | 62, 134–168 | One shared `edit` mutation for all rows; concurrent inline status writes can race | ℹ️ Info (from 02-REVIEW WR-05) | Low impact for a two-person household; trailing `invalidate()` refetch repairs after a visible flip. |

No blocker-level anti-patterns. No debt markers in phase source. `02-REVIEW.md` recorded 0 critical / 6 warning / 4 info and is advisory.

### Human Verification Required

See the `human_verification`, `behavior_unverified_items` and `prohibitions_flagged` frontmatter. Summary:

1. **WINDOWS #5–#11** — seven batched rendered-flow checks (log→history, cross-year no-request, delete-failure dialog, edit round-trip + overlap, filters + empty states, inline status revert-on-failure, quick-log two-tap). No component-test harness in this repo by design.
2. **Cross-device propagation** — an episode/status change on one device appears on the other after a focus refetch. Mechanism wired; no deployed multi-device environment (deferred with the follow-up infra plan, as in Phase 1).
3. **Flagged judgment-tier prohibitions LOG-03 / LOG-09 / LOG-10** — LLM-judge verdict is PASS but non-authoritative; a human should confirm no phase copy frames a figure as a legal entitlement, the overlap warning never shames or blocks, and quick-log never silently assigns a child/parent.
4. **Visual / UI-SPEC copy pass** on a 375px viewport — type scale, 44px targets, 16px native inputs (no iOS zoom), StatusBadge treatments, StatusSheet slide-up + reduced-motion, focus-trap/Escape/backdrop on the sheet and both dialogs, and every verbatim Copywriting Contract string.

### Gaps Summary

No blocking gaps. Every Success Criterion has a verified implementation in the codebase: the `entries` collection is live and its shape, five rules (deleteRule granted), date round-trip and unauthenticated lockout are proven by a re-run automated probe; the `src/api/entries.ts` seam is additive and SDK-fenced; the pure rule modules (`entryDates`, `entryOverlap`, `entryStatus`, `historyFilter`, `entryDisplay`) are exhaustively unit-tested and green under a non-EU timezone; `/log` handles create, edit (as the detail view), the cross-year and overlap gates, and hard delete; `/history` is server-sorted, filterable and carries the inline `StatusSheet`; and quick-log is wired from Overview through the per-device prefs cache to a replace-to-edit landing. `npm run lint`, `npm test` (215), `npm run test:tz` (215) and `npm run build` all pass.

Status is `human_needed` — not `passed` — because the phase's rendered-UI behaviours (WINDOWS #5–#11) are deliberately batched to a manual ledger, the SC1 "shows up on the other phone" clause cannot be observed without a deployed multi-device environment (same deferral as Phase 1), and three judgment-tier prohibitions carry only a non-authoritative LLM-judge verdict. Nothing in the codebase is missing, stubbed, or mis-wired.

---

_Verified: 2026-09-02_
_Verifier: Claude (gsd-verifier)_
