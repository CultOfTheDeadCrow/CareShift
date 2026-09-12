# Phase 3: Quota Overview, Limits & Alerts - Pattern Map

**Mapped:** 2026-09-12
**Files analyzed:** 16 new/modified files
**Analogs found:** 16 / 16

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/lib/quota/dateRange.ts` | utility | transform | `src/lib/entryDisplay.ts` (`dayCount`) | exact |
| `src/lib/quota/usedDays.ts` | utility | transform | `src/lib/historyFilter.ts` | role-match |
| `src/lib/quota/state.ts` | utility | transform | `src/lib/entryDates.ts` | role-match |
| `src/lib/quota/yearConfig.ts` | utility | transform | `src/lib/historyFilter.ts` (`yearOptions`) | role-match |
| `src/lib/quota/overview.ts` | utility | transform | `src/lib/historyFilter.ts` (`filterEntries`) | role-match |
| `src/lib/quota/yearOptions.ts` | utility | transform | `src/lib/historyFilter.ts` (`yearOptions`) | exact |
| `src/api/config.ts` (extend) | service | CRUD | `src/api/children.ts` | exact (idempotent-write pattern) |
| `src/api/errors.ts` (extend) | utility | transform | `src/api/errors.ts` (existing `isDuplicateId`) | exact |
| `src/schemas/yearConfig.ts` | model | request-response | `src/schemas/child.ts` | exact |
| `src/schemas/parent.ts` | model | request-response | `src/schemas/child.ts` | exact |
| `src/hooks/useYearConfigs.ts` | hook | CRUD | `src/hooks/useEntries.ts` + `src/hooks/useParents.ts` | exact |
| `src/hooks/useParents.ts` (extend, rename mutation) | hook | CRUD | `src/hooks/useEntries.ts` (`useEntryMutations`) | exact |
| `src/routes/Overview.tsx` | component/route | request-response | `src/routes/Overview.tsx` (current placeholder) + `src/routes/Log.tsx` (data loading/error shape) | role-match |
| `src/routes/Settings.tsx` | component/route | CRUD (form) | `src/routes/Settings.tsx` (current placeholder, `Dialog` usage) | exact |
| `src/routes/Log.tsx` (new over-limit gate) | route | event-driven | `src/routes/Log.tsx` (existing `findOverlap` gate, lines 184-215, 328-358) | exact |
| `src/components/QuotaCard.tsx` | component | request-response | `src/components/Dialog.tsx` / `ListRow.tsx` (styling + props conventions) | role-match |

## Pattern Assignments

### `src/lib/quota/dateRange.ts` (utility, transform)

**Analog:** `src/lib/entryDisplay.ts`

**Header-comment convention** (lines 1-8):
```typescript
// Pure presentation + counting helpers for a sick-day episode. Every function
// works by splitting the "YYYY-MM-DD" strings into integers — never via
// `new Date(dateString)`, which parses as UTC midnight and shifts the day under
// a non-UTC formatter (Pitfall 2). The co-located test runs under
// `npm run test:tz` (TZ=America/Los_Angeles) as well as the host timezone.
```

**Core pattern — `dayCount`, the string-split + `Date.UTC` technique to mirror** (lines 23-48):
```typescript
function parse(value: string): Ymd | null {
  const parts = value.split('-');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts.map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { year, month, day };
}

export function dayCount(start: string, end: string): number {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return 1;
  const startMs = Date.UTC(a.year, a.month - 1, a.day);
  const endMs = Date.UTC(b.year, b.month - 1, b.day);
  const days = Math.round((endMs - startMs) / 86_400_000) + 1;
  return days < 1 ? 1 : days;
}
```
Copy this "split into ints, never `new Date(str)`" discipline for `eachYmdInclusive`; either the integer day-incrementer or `Date.UTC` stepping (read via `getUTC*`) is acceptable per RESEARCH.md — both trace to this file's precedent.

**No error handling needed** — pure function, malformed input returns a safe default (`[]` or `1`), never throws.

---

### `src/lib/quota/usedDays.ts`, `overview.ts` (utility, transform)

**Analog:** `src/lib/historyFilter.ts`

**Imports pattern** (lines 1-8):
```typescript
// Pure filter + year-option derivation for the History list (LOG-08 / D-17 /
// D-18). No React import, co-located test — the src/lib/childrenViewState.ts
// precedent.
import type { Entry } from '../api/types';
```

**Core transform pattern — filter/derive over the loaded list, string-prefix year read** (lines 23-46):
```typescript
function startYear(entry: Entry): string {
  return entry.startDate.slice(0, 4);
}

export function filterEntries(entries: Entry[], filters: HistoryFilters): Entry[] {
  return entries.filter((entry) => {
    if (startYear(entry) !== filters.year) return false;
    if (filters.childId !== FILTER_ALL && entry.childId !== filters.childId) {
      return false;
    }
    if (filters.parentId !== FILTER_ALL && entry.parentId !== filters.parentId) {
      return false;
    }
    return true;
  });
}
```
`usedDays`/`usedDaysForParent` follow the same shape: filter entries by parent(+child), explode via `eachYmdInclusive`, bucket into a `Set<string>` keyed by `ymd.slice(0,4) === year`, return `.size`. `buildOverview` composes these the way `filterEntries` composes predicates — one pass, no mutation of the input array.

---

### `src/lib/quota/state.ts` (utility, transform)

**Analog:** `src/lib/entryDates.ts`

**Header + rule-order convention** (lines 1-19):
```typescript
// Pure date-range rules for a sick-day episode (LOG-04, LOG-05, D-10, D-12).
// ...
// RULE ORDER IS PART OF THE CONTRACT. The three rules run in this fixed order
// and the first match wins:
```
Apply the same "rule order is part of the contract" discipline to `quotaState`'s `over → at_limit → near(<=) → ok` precedence (D-04) — document it as explicitly as `entryDates.ts` documents its three rules.

**Core pattern** (lines 41-59, adapted): a small exported error/state union type plus one pure function returning it, no side effects, no fetching.

---

### `src/lib/quota/yearConfig.ts`, `yearOptions.ts` (utility, transform)

**Analog:** `src/lib/historyFilter.ts` (`yearOptions`, lines 48-60)

```typescript
export function yearOptions(entries: Entry[], currentYear: string): string[] {
  const years = new Set<string>([currentYear]);
  for (const entry of entries) {
    const year = startYear(entry);
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}
```
`overviewYearOptions(entries, configs, currentYear)` is a direct extension: seed the `Set` with `currentYear`, add every entry's start year AND every `year_configs.year`, then sort descending — same dedupe-and-sort idiom.

---

### `src/api/config.ts` (service, CRUD) — add `listYearConfigs`, `upsertYearConfig`, `renameParent`

**Analog:** `src/api/children.ts`

**Imports pattern** (lines 1-10):
```typescript
import { childInput, childPatch } from '../schemas/child';
import { pb } from './client';
import { todayYmd } from './dates';
import { isAborted, isDuplicateId } from './errors';
import { newRecordId } from './ids';
import { mapChildRecord } from './map';
import type { Child } from './types';
```
Mirror with `yearConfigInput`/`parentNameInput` schema imports, `pb`, a new `isDuplicateField` from `errors.ts`, existing `mapYearConfigRecord`/`mapParentRecord`.

**Idempotent create-with-duplicate-recovery pattern to copy for `upsertYearConfig`** (lines 43-63):
```typescript
export async function createChild(input: unknown): Promise<Child> {
  const dto = childInput.parse(input);
  const id = newRecordId();
  const body = { id, name: dto.name, birth_date: dto.birthDate ?? '', archived_at: '' };

  try {
    const record = await pb.collection(COLLECTION).create(body);
    return mapChildRecord(record);
  } catch (err) {
    if (isDuplicateId(err)) {
      const existing = await pb.collection(COLLECTION).getOne(id);
      return mapChildRecord(existing);
    }
    throw err;
  }
}
```
`upsertYearConfig` differs in one respect: it keys recovery on the unique `year` field (via a new `isDuplicateField(err, 'year')` predicate), not the record id, and it checks-then-updates on the happy path (read `getYearConfig(year)` first, since a plain patch is more common than a plain create here) — see RESEARCH.md's Pattern 3 code example for the exact shape. `renameParent` is a plain single-field `update`, structurally identical to `updateChild`.

**Existing read half already present** (`src/api/config.ts` lines 1-29) — extend this same file, do not create a new one:
```typescript
export async function listParents(): Promise<Parent[]> {
  const page = await pb.collection('parents').getList(1, 10, { sort: 'created,id' });
  return page.items.map(mapParentRecord);
}

export async function getYearConfig(year: number): Promise<YearConfig | null> {
  try {
    const record = await pb
      .collection('year_configs')
      .getFirstListItem(pb.filter('year = {:year}', { year }));
    return mapYearConfigRecord(record);
  } catch (err) {
    if (isUnauthorized(err)) throw err;
    const status = (err as { status?: number })?.status;
    if (status === 404) return null;
    throw err;
  }
}
```

---

### `src/api/errors.ts` (extend with `isDuplicateField`)

**Analog:** same file, existing `isDuplicateId` (lines 33-45):
```typescript
export function isDuplicateId(e: unknown): boolean {
  const err = parse(e);
  if (!err || err.status !== 400 || !err.fieldErrors) return false;
  return Boolean(err.fieldErrors.id);
}
```
Generalize to `isDuplicateField(e: unknown, field: string): boolean` — same shape, parameterize the field name; keep `isDuplicateId` as a thin wrapper (`isDuplicateField(e, 'id')`) or leave both for backward compatibility.

---

### `src/schemas/yearConfig.ts`, `src/schemas/parent.ts` (model, request-response)

**Analog:** `src/schemas/child.ts`

**Full pattern to copy** (lines 1-23, 39-51):
```typescript
// Mirrors `children.name` `max` in the create-children migration. ...
import { z } from 'zod';

export const CHILD_NAME_MAX = 100;

const name = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z.string().min(1, 'Enter a name.').max(CHILD_NAME_MAX, `Use at most ${CHILD_NAME_MAX} characters.`),
  );

export const childInput = z.object({ name, birthDate: birthDateInput });
export type ChildInput = z.infer<typeof childInput>;
```
`parentNameInput` copies this exact shape (trim + min(1) + max mirroring the `parents.display_name` migration bound, plus a `.test.ts` asserting the two numbers match — the established "prevents client/server drift" convention). `yearConfigInput` validates two positive integers (`perChildLimit`, `perParentCap`) with sane bounds — same `z.object` + exported type idiom, no migration-bound mirroring needed since these are user-set numbers.

---

### `src/hooks/useYearConfigs.ts` (hook, CRUD)

**Analog:** `src/hooks/useParents.ts` (query half) + `src/hooks/useEntries.ts` (mutation half)

**Query pattern — long staleTime, no focus refetch, for near-static config data** (full file, `useParents.ts` lines 1-23):
```typescript
import { useQuery } from '@tanstack/react-query';
import { listParents } from '../api/config';
import type { Parent } from '../api/types';

export const parentsQueryKey = ['parents'] as const;
const ONE_HOUR = 60 * 60 * 1000;

export function useParents() {
  return useQuery<Parent[]>({
    queryKey: parentsQueryKey,
    queryFn: () => listParents(),
    staleTime: ONE_HOUR,
    refetchOnWindowFocus: false,
  });
}
```
Copy verbatim for `useYearConfigs` (`queryFn: () => listYearConfigs()`), same `ONE_HOUR` staleTime rationale (limits change ~yearly).

**Mutation pattern — invalidate on success** (`useEntries.ts` lines 44-70):
```typescript
export function useEntryMutations(): UseEntryMutations {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: entriesQueryKey });

  const add = useMutation<Entry, unknown, EntryInput>({
    mutationFn: (input) => createEntry(input),
    onSuccess: (created) => {
      queryClient.setQueryData<Entry[]>(entriesQueryKey, (old) =>
        old ? [created, ...old.filter((e) => e.id !== created.id)] : [created],
      );
      return invalidate();
    },
  });
  // edit / remove mutations follow the same onSuccess: invalidate shape
}
```
`useYearConfigMutation` (upsert) and a parent-rename mutation both follow the simpler `onSuccess: invalidate` form (no optimistic cache splice needed — config rows are few and read on Settings/Overview mount).

---

### `src/routes/Overview.tsx` (route, request-response)

**Analog:** current placeholder (full file, to replace) + `src/routes/Log.tsx` for the loading/error/data-composition shape.

**Loading/error/composed-data shape to copy from `Log.tsx`** (lines 289-326):
```typescript
{loading ? (
  <div className={styles.list}>
    <SkeletonRow />
    <SkeletonRow />
    <SkeletonRow />
  </div>
) : failed ? (
  <ErrorCard onRetry={() => { children.refetch(); parents.refetch(); entries.refetch(); }}>
    {LOAD_FAILED}
  </ErrorCard>
) : (
  <>
    {/* real content */}
  </>
)}
```
Overview composes `useEntries()`, `useChildren()`, `useParents()`, `useYearConfigs()` the same way Log.tsx composes its three queries, derives `loading`/`failed` booleans from their `isLoading`/`isError`, then calls `buildOverview(...)` once the data is ready. **Keep the existing quick-log CTA** (`Button` → `navigate('/log')`) from the current placeholder (lines 17-24).

---

### `src/routes/Settings.tsx` (route, CRUD form)

**Analog:** current placeholder (full file, to extend, not replace) — keep the sign-out `Dialog` block as-is.

**Full current file is the base to extend** (lines 1-58) — add a "Yearly limits" section above or below the sign-out button using the same `placeholder`/`styles` module pattern, `useState` for form fields, and a save-mutation loading/error treatment styled like the sign-out `Dialog` confirm-in-flight prop (`confirmInFlight={remove.isPending}` equivalent → `Button inFlight={mutation.isPending}`).

**Form input validation pattern** — reuse `src/components/Input.tsx` + zod `safeParse` + inline error, per RESEARCH.md's `ChildForm` precedent (not shown here — read `src/components/forms/ChildForm.tsx` if further form-wiring detail is needed during planning).

---

### `src/routes/Log.tsx` (route, event-driven) — add the over-limit save gate

**Analog:** same file, existing overlap gate (lines 181-221, 328-358) — structural copy target per RESEARCH.md Pattern 4.

**Gate pattern to copy exactly** (lines 184-221):
```typescript
function handleSubmit(values: EntryFormValues) {
  const hit = findOverlap(
    { id: editingEntry?.id, childId: values.childId, startDate: values.startDate, endDate: values.endDate },
    entryList,
  );
  if (hit) {
    resetActiveMutation();
    setPendingValues(values);
    setOverlapHit(hit);
    return;
  }
  runMutation(values);
}

function closeOverlap() {
  resetActiveMutation();
  setOverlapHit(null);
  setPendingValues(null);
}

function confirmOverlap() {
  const values = pendingValues;
  resetActiveMutation();
  setOverlapHit(null);
  setPendingValues(null);
  if (values) runMutation(values);
}
```
Add a second `pendingOverLimit` state + `overLimitHit` (or fold into a single "pending confirmation" reducer) that runs the quota engine against `[...entryList, candidate]` instead of `findOverlap`; sequence it either before or after the overlap check inside `handleSubmit` (planner's call per D-11).

**Dialog JSX pattern to copy** (lines 349-358):
```typescript
<Dialog
  open={overlapHit !== null}
  title={OVERLAP_TITLE}
  confirmLabel={OVERLAP_CONFIRM}
  cancelLabel={OVERLAP_CANCEL}
  onConfirm={confirmOverlap}
  onCancel={closeOverlap}
>
  {overlapBody}
</Dialog>
```
Add a second `<Dialog>` block below it with `confirmLabel="Save anyway"`, body text naming which meter is exceeded and by how much (no legal-advice framing, per LOG-03/LOG-09 carried-forward prohibitions).

**Reused pure predicate** — `src/lib/entryOverlap.ts` (`findOverlap`, full file) is the direct model for how the over-limit check should be shaped: a pure function taking a candidate + the existing list, returning a hit or `null`, with the same "operates only on the already-loaded list, no fetch" contract (lines 9-12).

---

### `src/components/QuotaCard.tsx` (component, request-response)

**Analog:** `src/components/Dialog.tsx` for prop/style conventions (typed props interface, CSS module import, no business logic — pure presentation of a passed-in view-model). No direct card-list analog exists; build fresh following the `Dialog.tsx` / `ListRow.tsx` conventions: a typed props interface, a `.module.css` sibling, and zero data-fetching (accepts the already-built view-model rows as props, per D-03 — never re-derives quota math).

## Shared Patterns

### Pure module + co-located test + `test:tz`
**Source:** `src/lib/entryDates.ts`, `src/lib/entryDisplay.ts`, `src/lib/entryOverlap.ts`, `src/lib/historyFilter.ts`
**Apply to:** every file under `src/lib/quota/`
```typescript
// Header comment states the module's no-Date-from-string rule and the
// `npm run test:tz` requirement, e.g.:
// "No Date object is ever constructed from an argument... The co-located
//  test is green under `npm run test:tz`."
```

### API seam — SDK only touched in `src/api/*`
**Source:** `src/api/children.ts`, `src/api/config.ts`
**Apply to:** `upsertYearConfig`, `renameParent`, `listYearConfigs`
```typescript
import { pb } from './client';
// ... pb.collection(COLLECTION).create/update/getFullList only here
```

### Idempotent write with duplicate-field recovery
**Source:** `src/api/children.ts:createChild` (lines 43-63), `src/api/errors.ts:isDuplicateId` (lines 33-45)
**Apply to:** `upsertYearConfig` (keyed on the `year` unique index via a generalized `isDuplicateField`)

### Thin TanStack Query hook (query + invalidating mutation)
**Source:** `src/hooks/useParents.ts` (query), `src/hooks/useEntries.ts` (mutation)
**Apply to:** `useYearConfigs`, `useYearConfigMutation`, parent-rename mutation

### Confirm-dialog save gate
**Source:** `src/routes/Log.tsx` lines 184-221, 349-358; `src/components/Dialog.tsx` (full file)
**Apply to:** the new over-limit save gate in `Log.tsx`

### zod schema mirroring a migration bound
**Source:** `src/schemas/child.ts` (`CHILD_NAME_MAX` pattern, lines 1-23)
**Apply to:** `src/schemas/parent.ts` (display-name max mirroring `parents` migration), `src/schemas/yearConfig.ts` (positive-int bounds)

## No Analog Found

None — every file has at least a role-match analog in the existing codebase; this phase is purely additive over established `src/lib/`, `src/api/`, `src/hooks/`, `src/routes/`, `src/components/` conventions.

## Metadata

**Analog search scope:** `src/lib/`, `src/api/`, `src/hooks/`, `src/routes/`, `src/components/`, `src/schemas/`
**Files scanned:** `entryDates.ts`, `entryDisplay.ts`, `entryOverlap.ts`, `historyFilter.ts`, `config.ts`, `children.ts`, `errors.ts`, `useParents.ts`, `useEntries.ts`, `Overview.tsx`, `Settings.tsx`, `Log.tsx`, `Dialog.tsx`, `child.ts`
**Pattern extraction date:** 2026-09-12
