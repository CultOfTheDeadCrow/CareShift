---
phase: 03-quota-overview-limits-alerts
reviewed: 2026-09-13T00:00:00Z
depth: standard
files_reviewed: 44
files_reviewed_list:
  - .github/workflows/deploy.yml
  - deploy/README.md
  - scripts/verify-config-writes.sh
  - src/api/config.test.ts
  - src/api/config.ts
  - src/api/errors.test.ts
  - src/api/errors.ts
  - src/components/NeedsAttentionList.module.css
  - src/components/NeedsAttentionList.tsx
  - src/components/QuotaCard.module.css
  - src/components/QuotaCard.tsx
  - src/components/QuotaStateMarker.module.css
  - src/components/QuotaStateMarker.tsx
  - src/components/YearSwitcher.module.css
  - src/components/YearSwitcher.tsx
  - src/components/icons/index.tsx
  - src/guards/configApiSurface.test.ts
  - src/hooks/useParents.ts
  - src/hooks/useYearConfigs.ts
  - src/lib/quota/dateRange.test.ts
  - src/lib/quota/dateRange.ts
  - src/lib/quota/overLimit.test.ts
  - src/lib/quota/overLimit.ts
  - src/lib/quota/overview.test.ts
  - src/lib/quota/overview.ts
  - src/lib/quota/state.test.ts
  - src/lib/quota/state.ts
  - src/lib/quota/usedDays.test.ts
  - src/lib/quota/usedDays.ts
  - src/lib/quota/yearConfig.test.ts
  - src/lib/quota/yearConfig.ts
  - src/lib/quota/yearOptions.test.ts
  - src/lib/quota/yearOptions.ts
  - src/routes/History.flows.test.tsx
  - src/routes/Log.flows.test.tsx
  - src/routes/Log.tsx
  - src/routes/Overview.flows.test.tsx
  - src/routes/Overview.module.css
  - src/routes/Overview.tsx
  - src/routes/Settings.flows.test.tsx
  - src/routes/Settings.module.css
  - src/routes/Settings.tsx
  - src/schemas/parent.test.ts
  - src/schemas/parent.ts
  - src/schemas/yearConfig.test.ts
  - src/schemas/yearConfig.ts
  - src/styles/tokens.css
findings:
  critical: 0
  warning: 4
  info: 4
  total: 8
status: issues_found
---

# Phase 03: Code Review Report

**Reviewed:** 2026-09-13
**Depth:** standard
**Files Reviewed:** 44 (also read, for call-site confirmation only, `src/components/EntryForm.tsx` and `src/schemas/entry.ts` — not modified, not double-counted in scope)
**Status:** issues_found

## Summary

The quota engine (`src/lib/quota/*`) is careful, well-tested, deterministic code:
`eachYmdInclusive`, `usedDays`/`usedDaysForParent`, `quotaState`, `resolveYearConfig`
and `findOverLimit` all match their documented contracts against the test suites I
traced them against by hand, including the boundary matrices (`at_limit` vs `near`,
"over" precedence, distinct-date unions across overlapping episodes/children). The
config write seam (`src/api/config.ts`) correctly withholds delete on `year_configs`,
recovers from the two-device duplicate-year race, and is proven — not just asserted —
against a live PocketBase instance by `scripts/verify-config-writes.sh`. No secrets,
`eval`, `innerHTML`, or injection patterns were found in any reviewed file.

I did find one reachable stale-state race in the Settings save-confirmation banner
(wrong year attributed to a save), a misleading empty-state message on Overview for a
household whose children are all archived, a documented-but-unenforced input
constraint in the quota engine's date primitive, and an unescaped shell/JSON
injection surface in the (dev-only) verification script. None of these are exploitable
security holes or cause incorrect data to be written server-side, but each is a real,
traceable defect — not a style nit — and is detailed below.

## Warnings

### WR-01: Settings "Limits saved for {year}" banner can name the wrong year after an in-flight save

**File:** `src/routes/Settings.tsx:70-76, 111, 157-159`
**Issue:** The `YearSwitcher` in `YearlyLimitsSection` is not gated on `upsert.isPending`
(only the two `Input` fields are, via `disabled={upsert.isPending}`). If a user presses
"Save limits" for year 2026 and, before the mutation resolves, clicks "Next year" /
"Previous year", `handleYearChange` updates `selectedYear` immediately (it does not
block on the in-flight mutation). When the original mutation's `onSuccess` fires
(`() => setSaved(true)`), the success banner `` `Limits saved for ${selectedYear}.` ``
reads `selectedYear` from the *current* render — which is now the newly-selected year,
not the year that was actually part of the `upsert.mutate({ year: Number(selectedYear), ... })`
call captured at submit time. The correct year's row IS written server-side (the
mutation variables were captured correctly at submit time), but the confirmation text
misattributes the save to whatever year the user has since switched to. For an app
whose entire value proposition is precise per-year entitlement tracking, telling a
parent "Limits saved for 2027" when 2026 was actually updated is a real, user-facing
correctness bug.
**Fix:** Read the saved year from the mutation's own captured variables instead of
live component state, e.g.:
```tsx
const [savedYear, setSavedYear] = useState<string | null>(null);
...
upsert.mutate(
  { year: Number(selectedYear), input: parsed.data },
  { onSuccess: () => { setSaved(true); setSavedYear(selectedYear); } },
);
...
{saved ? <p className={styles.saveSuccess}>{`Limits saved for ${savedYear}.`}</p> : null}
```
or simply disable the `YearSwitcher` while `upsert.isPending` is true, preventing the
race entirely.

### WR-02: Overview's "No children yet" empty state can show for a household that has children (all archived)

**File:** `src/routes/Overview.tsx:74-76, 95, 101-108`
**Issue:** `cardChildren` is `children.filter((c) => isActive(c) || hasEpisodeInYear(c, entries, selectedYear))`, and `showEmpty = !loading && !failed && cardChildren.length === 0`. If every child in the household has since been archived (e.g., all kids turned 12) and none of them has a logged episode in the currently-viewed year, `cardChildren` is empty and the screen renders the full "No children yet" empty state with `EMPTY_BODY` = "Add the children you want to track sick days for, then their quota appears here." and a "Go to Children" CTA — even though the household unambiguously has children on record. This is a plausible, easily-reached state (view any year before/without an episode once every child is archived), and the copy actively misleads the user into thinking no children have ever been added.
**Fix:** Distinguish "zero children exist at all" from "zero cards for this year" — e.g. gate the true empty state on `children.data?.length === 0` and render a distinct (or no) message when children exist but none qualify for a card in the selected year.

### WR-03: `eachYmdInclusive`/`parse` in the quota engine doesn't validate month/day ranges, contradicting its own documented contract

**File:** `src/lib/quota/dateRange.ts:28-36, 50-72`
**Issue:** The doc comment on `eachYmdInclusive` promises `[]` "for a malformed input," and `parse()` only checks `parts.length === 3` and `Number.isInteger` on each part — it never checks `1 <= month <= 12` or `1 <= day <= daysInMonth`. If a value like `"2026-13-05"` (month 13) ever reaches this function, `daysInMonth(year, 13)` returns `DAYS_IN_MONTH[12]`, which is `undefined` (array has 12 entries, indices 0-11); the loop's `day > daysInMonth(...)` comparison against `undefined` is always `false`, so the day counter never rolls over and the loop free-runs incrementing `day` up to the 100,000-iteration ceiling, emitting thousands of bogus but real-looking `"2026-13-NN"` strings that DO match a `.slice(0,4) === '2026'` year filter — silently corrupting a `usedDays`/`findOverLimit` count instead of returning `[]`. In the current app this primitive is only ever fed dates that have already passed `src/schemas/date.ts`'s `ymd` real-calendar-date check (confirmed via `src/schemas/entry.ts`), so it is not reachable today — but this is the single shared primitive the entire quota engine (the app's core value) is built on, and its contract as documented is not actually enforced in code.
**Fix:** Validate `month` (1-12) and `day` (1-31, or better `1..daysInMonth(year, month)`) inside `parse()` and return `null` (→ `[]`) on any out-of-range value, matching the documented "malformed input" behavior exactly.

### WR-04: `scripts/verify-config-writes.sh` builds JSON request bodies via unescaped string interpolation

**File:** `scripts/verify-config-writes.sh:71-75, 100-118, 129-133`
**Issue:** Several `curl -d "{...${var}...}"` calls interpolate shell variables directly into a JSON literal without escaping quotes/backslashes — e.g. `original_name` (read live from the server's `display_name` field) is re-embedded verbatim in the restore-PATCH body at line 117, and `throwaway_pw`/`throwaway_email` are similarly interpolated at lines 71-75 and 86-89. If any of these values ever contain a `"` or `\` (e.g. an operator sets a parent's display name to something like `O"Brien`), the resulting JSON body becomes malformed, and the script will either fail with a misleading `fail` message or — in the restore step specifically — silently fail to restore the original `display_name`, leaving the `parents` row corrupted after a "PASS" run.
**Fix:** Use `jq -n --arg name "$original_name" '{display_name: $name}'` (or `python3 -c 'import json,sys; print(json.dumps({...}))'`) to build every JSON body instead of string interpolation.

## Info

### IN-01: `usedDays` and `usedDaysForParent` duplicate their entire loop body

**File:** `src/lib/quota/usedDays.ts:16-47`
**Issue:** The two functions differ only by one extra `entry.childId !== childId` filter condition; the distinct-date-set-building loop is otherwise identical. Any future change to the date-bucketing logic (e.g. a timezone or leap-second fix) requires remembering to update both functions in lockstep — the exact class of bug D-01's comments are trying to prevent elsewhere.
**Fix:** Factor the shared loop into a private helper, e.g. `collectDates(entries, year, predicate)`, and have both exported functions call it with a different predicate.

### IN-02: Non-null assertions on `PENDING_NOTE`/`NOT_SUBMITTED` would crash the whole app at import time if `entryStatus`'s tone grouping ever loses an "attention" option

**File:** `src/lib/quota/overview.ts:17-20`
**Issue:** `NOTE_OPTIONS.find(...)!` and `SUBMISSION_OPTIONS.find(...)!` use non-null assertions with no runtime guard. If a future edit to `src/lib/entryStatus.ts` ever removes the "attention"-toned option from either list (intentionally or by mistake) without a paired update here, `PENDING_NOTE`/`NOT_SUBMITTED` become `undefined` at module-load time, and every subsequent `.value`/`.badgeLabel` access throws — breaking Overview (and anything importing this module) for both users, with a stack trace instead of a graceful fallback.
**Fix:** Either add an explicit runtime assertion with a descriptive error message (`if (!PENDING_NOTE) throw new Error(...)`) so a future regression fails fast and legibly, or add a guard test in `overview.test.ts` that fails loudly if `entryStatus.ts`'s tone grouping ever drops the "attention" option.

### IN-03: Dead ternaries in `Log.tsx`'s create-mutation payload

**File:** `src/routes/Log.tsx:181-182`
**Issue:** `endDate: values.endDate === '' ? undefined : values.endDate` and `comment: values.comment === '' ? undefined : values.comment` are unreachable in practice: `EntryFormValues`'s own contract (`src/components/EntryForm.tsx:24-26`) guarantees `endDate` is "always a concrete YYYY-MM-DD" (mirrored onto the start before the value leaves the form), and `comment` similarly always arrives as `parsed.data.comment ?? ''`. The `=== ''` branch for `endDate` can never be taken given the current form implementation.
**Fix:** Either remove the dead branch (trust the type contract) or add a one-line comment noting it's deliberate defense-in-depth against a future `EntryForm` change that violates its own documented contract.

### IN-04: `YearSwitcher` can end up with both arrows permanently disabled if the selected year drops out of `availableYears`

**File:** `src/components/YearSwitcher.tsx:19-23`
**Issue:** `previousDisabled`/`nextDisabled` are derived from `availableYears.indexOf(year)`. If the currently-selected year is no longer present in `availableYears` (e.g., in Overview or Settings, the sole entry that made a past year reachable via the D-09 union is deleted or edited on another device while that year is being viewed, and the entries query refetches), `index` becomes `-1`, making both `previousDisabled` and `nextDisabled` true simultaneously — stranding the user on that year with no in-app way back to a valid year short of navigating away and returning (which resets `selectedYear` to `currentYear`). Low probability (requires a concurrent cross-device edit while an old/unusual year is selected) and non-destructive, but worth a defensive clamp.
**Fix:** In the parent components (`Overview`, `Settings`), reset `selectedYear` to `currentYear` (or the nearest available year) via an effect when `selectedYear` is no longer present in the freshly-computed `availableYears`.

---

_Reviewed: 2026-09-13_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
