---
phase: 02-sick-day-logging-paperwork
reviewed: 2026-09-02T11:21:50Z
depth: standard
files_reviewed: 38
files_reviewed_list:
  - pb_migrations/1756400900_create_entries.js
  - scripts/verify-entries-collection.sh
  - src/App.tsx
  - src/api/types.ts
  - src/api/map.ts
  - src/api/entries.ts
  - src/api/entries.test.ts
  - src/api/map.test.ts
  - src/schemas/entry.ts
  - src/schemas/entry.test.ts
  - src/hooks/useEntries.ts
  - src/hooks/useParents.ts
  - src/lib/entryDisplay.ts
  - src/lib/entryDisplay.test.ts
  - src/lib/entryDates.ts
  - src/lib/entryDates.test.ts
  - src/lib/entryOverlap.ts
  - src/lib/entryOverlap.test.ts
  - src/lib/entryStatus.ts
  - src/lib/entryStatus.test.ts
  - src/lib/historyFilter.ts
  - src/lib/historyFilter.test.ts
  - src/platform/prefs.ts
  - src/platform/prefs.test.ts
  - src/components/ChildChips.tsx
  - src/components/ParentSegmented.tsx
  - src/components/EntryForm.tsx
  - src/components/StatusBadge.tsx
  - src/components/StatusFields.tsx
  - src/components/StatusSheet.tsx
  - src/components/icons/index.tsx
  - src/routes/Log.tsx
  - src/routes/History.tsx
  - src/routes/Overview.tsx
  - src/routes/navItems.ts
  - src/guards/entriesApiSurface.test.ts
  - src/guards/entryFormState.test.ts
  - src/guards/historyScreenState.test.ts
  - src/guards/migrationRules.test.ts
findings:
  critical: 0
  warning: 6
  info: 4
  total: 10
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-09-02T11:21:50Z
**Depth:** standard
**Files Reviewed:** 38
**Status:** issues_found

## Summary

Phase 2 adds the `entries` collection migration, the `src/api/entries.ts` CRUD seam,
pure date/overlap/status/filter helpers, the `/log` form route, the History screen,
and an inline status sheet. The date logic is careful and well-tested — every helper
works on `"YYYY-MM-DD"` string parts and is exercised under `TZ=America/Los_Angeles`,
matching the project's hard "never `new Date()` on a stored date" rule. The migration
assigns all five API rules explicitly and the guard tests fence the delete surface and
the users-collection lock.

No blocker-level defects were found: no injection paths (all rendering is React-escaped
text, no `dangerouslySetInnerHTML`/`eval` in app code), no null-deref crashes, no auth
bypass in the app layer. The findings below are robustness and consistency defects. The
two that matter most: `mapEntryRecord` performs an unchecked enum cast at the API trust
boundary (contradicting the project's "defensively validate API responses" rule), and
the overlap warning fires on every full-form edit rather than only when dates move into
a clash (a deviation from D-25).

## Narrative Findings (AI reviewer)

### Warnings

#### WR-01: `mapEntryRecord` casts DB strings to status enums with no runtime validation

**File:** `src/api/map.ts:62-63`
**Issue:** `noteStatus: str(record.note_status) as NoteStatus` and the matching
`submission_status` line coerce whatever the DB returns straight into the typed union.
The `entries` migration stores these as free `text` columns (D-03) with the enum
enforced only in `src/schemas/entry.ts` on write — so the read path has *no* guard. A
value written by a future migration, an admin-UI edit, or data corruption flows through
as a fake `NoteStatus`. Downstream that degrades quietly but wrongly: `statusTone()`
falls to `'muted'`, `noteBadgeLabel()`/`submissionBadgeLabel()` render an empty string,
`StatusFields` shows no radio selected, and `buildPatch` in `Log.tsx` then compares the
bogus value to itself and never repairs it on save. CLAUDE.md explicitly calls for
"validate form input and (defensively) API responses".
**Fix:**
```ts
import { NOTE_STATUS_VALUES, SUBMISSION_STATUS_VALUES } from '../schemas/entry';

function noteStatus(v: unknown): NoteStatus {
  const s = str(v);
  return (NOTE_STATUS_VALUES as readonly string[]).includes(s)
    ? (s as NoteStatus)
    : 'pending'; // safe, matches the create default
}
// ...same for submissionStatus with 'not_submitted'
```

#### WR-02: Overlap warning re-fires on every edit-form save, not only on a date move

**File:** `src/routes/Log.tsx:184-201`
**Issue:** `handleSubmit` runs `findOverlap` on every submit in both modes. D-25 scopes
the edit-mode warning to "an edit that moves dates into a clash". When two episodes for
one child legitimately share a day (both parents logged it, "Save anyway" was already
accepted once), every later edit of either episode — even a comment-only or
status-only change through the full edit form — reopens the "This overlaps another sick
day" dialog. The check should be skipped when the submitted range is unchanged.
**Fix:**
```ts
function handleSubmit(values: EntryFormValues) {
  const datesMoved =
    !editingEntry ||
    values.startDate !== editingEntry.startDate ||
    values.endDate !== editingEntry.endDate;
  const hit = datesMoved
    ? findOverlap({ id: editingEntry?.id, childId: values.childId,
        startDate: values.startDate, endDate: values.endDate }, entryList)
    : null;
  // ...
}
```

#### WR-03: Verification probe hardcodes a throwaway password and registers cleanup too late

**File:** `scripts/verify-entries-collection.sh:94,92-111`
**Issue:** Line 94 sets `throwaway_pw="entries-probe-password-123"` — a credential
literal that directly contradicts the script's own header ("No credential is ever a
literal in this file — all come from the environment"). The throwaway `users` record is
created at line 92, but `trap cleanup EXIT` is not registered until line 111; a failure
at lines 97-98 (`jget` of the new user id) leaves a real, authenticable `users` record
with a known weak password in the auth collection. Any `users` row can `auth-with-password`
and then has full CRUD over the GDPR Art. 9 data. `PB_URL` can point at any instance.
**Fix:** Generate the password randomly (`throwaway_pw="$(head -c 18 /dev/urandom | base64)"`),
and move `trap cleanup EXIT` to the line immediately after the `create_user` call so no
early-exit path can orphan the record.

#### WR-04: Verification probe builds JSON bodies by raw string interpolation of credentials

**File:** `scripts/verify-entries-collection.sh:52-55,92-96,113-116`
**Issue:** Request bodies are assembled as `-d "{\"identity\":\"${PB_SUPERUSER_EMAIL}\",\"password\":\"${PB_SUPERUSER_PASSWORD}\"}"`.
A password containing `"`, `\`, or a newline breaks the JSON or injects sibling fields
into the request object. Same pattern for the throwaway email/password on lines 92-96.
**Fix:** Build every request body with `python3 -c 'import json,sys; print(json.dumps({...}))'`
(python3 is already a hard dependency) or `jq -n`, passing the values via `--arg`.

#### WR-05: History shares one `edit` mutation across all rows; concurrent inline status writes race

**File:** `src/routes/History.tsx:62,134-168`
**Issue:** Every row and the status sheet drive the single `edit` mutation from
`useEntryMutations()`. `changeNote`/`changeSubmission` call `edit.reset()` then
`edit.mutate(...)`, but `reset()` does not cancel an in-flight request — both PATCHes
run. If an earlier request resolves last, its `onSuccess` calls
`applyToCache(entry.id, { noteStatus: <earlier value> })` and `clearOverride`, writing
the superseded value into the cache and dropping the optimistic override; only the
trailing `invalidate()` refetch repairs it, after a visible flip. Low impact for a
two-person household but it is an unsynchronised cache mutation.
**Fix:** Key the optimistic state and the error surface per entry+field, and either
disable a row's controls while its own write is pending or ignore a mutation result
whose variables are not the latest submitted for that entry.

#### WR-06: `findOverlap` treats an entry with an empty date string as overlapping everything

**File:** `src/lib/entryOverlap.ts:37`; `src/api/map.ts:60-61`
**Issue:** `mapEntryRecord` falls back to `startDate: '' / endDate: ''` when
`nullableYmd` returns null. `findOverlap`'s test `candidate.startDate <= entry.endDate && entry.startDate <= candidate.endDate`
is true for every candidate when `entry.endDate === ''` (`x <= ''` is false, but
`'' <= x` and `entry.startDate('') <= candidate.endDate` are true → the second half
governs and a `''`/`''` entry matches any candidate). The `start_date`/`end_date`
columns are `required: true` so this is defensive-only, but a single bad row would make
every new episode for that child warn.
**Fix:** Skip malformed rows: `if (!entry.startDate || !entry.endDate) continue;` at the
top of the loop, and/or have `mapEntryRecord` drop/flag rows with empty required dates.

### Info

#### IN-01: Prop named `children` holding `Child[]` shadows React's reserved prop

**File:** `src/components/ChildChips.tsx:8,20`; `src/components/EntryForm.tsx:63,317`
**Issue:** `ChildChipsProps.children: Child[]` and `EntryFormProps.children: Child[]`
reuse the reserved `children` name for a domain array. It works only because callers
always pass it as an explicit attribute; JSX nesting syntax would silently conflict and
some lint/tooling flags `children` typed as non-`ReactNode`.
**Fix:** Rename to `items` / `childList`.

#### IN-02: `icons/index.tsx` header comment is stale

**File:** `src/components/icons/index.tsx:13-16`
**Issue:** The comment enumerates "seven glyphs ... Plus two navigation glyphs (Overview,
Settings)" but the module also exports `Archive`, `HistoryIcon`, and `ChildrenIcon`
(`HistoryIcon` is this phase's D-15 addition).
**Fix:** Update the glyph inventory in the comment.

#### IN-03: The bare-date round-trip (RESEARCH A2) is only checked by an ad-hoc probe

**File:** `pb_migrations/1756400900_create_entries.js:16-20`; `scripts/verify-entries-collection.sh:125-142`
**Issue:** `start_date`/`end_date` are PocketBase `date` columns written as bare
`"YYYY-MM-DD"`. Correctness depends on PocketBase storing/returning that as UTC midnight
with no timezone conversion. A non-UTC-configured instance could shift the stored day by
one on write — the exact year-boundary corruption D-11 exists to prevent — and nothing
in CI catches it; only `verify-entries-collection.sh` does, against whatever `PB_URL`
it is pointed at.
**Fix:** Run the probe against the production instance during deploy, and add a
CI job that runs it against an ephemeral PocketBase.

#### IN-04: `Log.tsx` shows the load-failure card for a valid edit id during a background refetch

**File:** `src/routes/Log.tsx:124-131`
**Issue:** `failed` becomes true when `mode === 'edit' && !entries.isPending && entries.data !== undefined && editingEntry === null`.
If an episode was created on another device, navigating to `/log?id=<newId>` renders the
"Couldn't load the form" card until the mount refetch resolves, then re-renders
correctly — a brief false error for a legitimate id.
**Fix:** Also require `!entries.isFetching` before treating a missing `editingEntry` as a
hard failure, or show the skeleton while a refetch is in flight.

---

_Reviewed: 2026-09-02T11:21:50Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
