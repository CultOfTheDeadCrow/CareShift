// The pure Overview view-model builder (D-03). Takes the already-loaded
// entries/children/parents lists plus the resolved limits for the viewed year
// and returns a plain object the route only renders — all quota arithmetic
// lives here and in its siblings (dateRange, usedDays, yearConfig); the UI
// never re-derives it (Pitfall 4).
import type { Child, Entry, Parent } from '../../api/types';
import { NOTE_OPTIONS, SUBMISSION_OPTIONS, statusTone } from '../entryStatus';
import { QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT, overOf, quotaState, remainingOf } from './state';
import type { QuotaState } from './state';
import { usedDays, usedDaysForParent } from './usedDays';
import type { ResolvedLimits } from './yearConfig';

// The single "you owe an action" note/submission option, derived from
// src/lib/entryStatus.ts's own attention-tone grouping rather than a
// re-listed string literal — a 4th status stays a one-file change there
// (plan action text, D-12/D-13).
const PENDING_NOTE = NOTE_OPTIONS.find((option) => statusTone(option.value) === 'attention')!;
const NOT_SUBMITTED = SUBMISSION_OPTIONS.find(
  (option) => statusTone(option.value) === 'attention',
)!;

const UNKNOWN_CHILD_NAME = 'Unknown child';

export interface AttentionRow {
  entryId: string;
  childName: string;
  startDate: string;
  endDate: string;
  reasons: string[];
}

/**
 * The Overview's "Needs attention" rows (ALERT-03/04, D-12/D-13): every
 * episode in `year` whose doctor's-note is pending or whose submission is not
 * submitted, sorted oldest-`startDate`-first with an `id` tiebreaker so both
 * phones render the same order. Purely derived every call — no stored
 * "resolved" flag, no dismissal (deleting or editing an entry simply removes
 * or changes its row on the next call, Pitfall 16).
 */
export function needsAttention(entries: Entry[], children: Child[], year: string): AttentionRow[] {
  return entries
    .filter((entry) => entry.startDate.slice(0, 4) === year)
    .filter(
      (entry) =>
        entry.noteStatus === PENDING_NOTE.value || entry.submissionStatus === NOT_SUBMITTED.value,
    )
    .map((entry) => {
      const reasons: string[] = [];
      if (entry.noteStatus === PENDING_NOTE.value) reasons.push(PENDING_NOTE.badgeLabel);
      if (entry.submissionStatus === NOT_SUBMITTED.value) reasons.push(NOT_SUBMITTED.badgeLabel);
      const childName = children.find((child) => child.id === entry.childId)?.name ?? UNKNOWN_CHILD_NAME;
      return {
        entryId: entry.id,
        childName,
        startDate: entry.startDate,
        endDate: entry.endDate,
        reasons,
      };
    })
    .sort((a, b) => {
      if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
      return a.entryId < b.entryId ? -1 : a.entryId > b.entryId ? 1 : 0;
    });
}

export interface OverviewCell {
  parentId: string;
  parentName: string;
  used: number;
  limit: number;
  state: QuotaState;
  remaining: number;
  over: number;
}

export interface OverviewChildCard {
  childId: string;
  childName: string;
  archived: boolean;
  cells: OverviewCell[];
}

/**
 * One parent's total-days-used row against the per-parent overall cap
 * (QUOTA-02, D-06's "Overall cap" card). Computed independently from every
 * per-child cell — the same engine, called with different args (D-03) — so a
 * child cell reaching `at_limit` imposes nothing on this row and vice versa.
 */
export interface OverviewCapRow {
  parentId: string;
  parentName: string;
  used: number;
  cap: number;
  state: QuotaState;
  remaining: number;
  over: number;
}

export interface OverviewModel {
  year: string;
  limits: ResolvedLimits | null;
  childCards: OverviewChildCard[];
  /** One row per parent, in `parents` order — always rendered last as the
   *  "Overall cap" card (D-06), regardless of any card's state. */
  capByParent: OverviewCapRow[];
  /** The "Needs attention" rows for the viewed year (ALERT-03/04). */
  attention: AttentionRow[];
}

export interface BuildOverviewInput {
  entries: Entry[];
  children: Child[];
  parents: Parent[];
  year: string;
  limits: ResolvedLimits | null;
}

/**
 * Build the Overview grid's view-model. `children` and `parents` are mapped
 * in the exact order given — deterministic, never re-sorted by figure or
 * state. When `limits` is null every cell's `limit` is 0 and every cap row's
 * `cap` is 0, so the screen renders a defined state instead of NaN.
 */
export function buildOverview(input: BuildOverviewInput): OverviewModel {
  const { entries, children, parents, year, limits } = input;
  const limit = limits?.perChildLimit ?? 0;
  const cap = limits?.perParentCap ?? 0;

  const childCards: OverviewChildCard[] = children.map((child) => ({
    childId: child.id,
    childName: child.name,
    archived: child.archivedAt !== null,
    cells: parents.map((parent) => {
      const used = usedDays(entries, parent.id, child.id, year);
      return {
        parentId: parent.id,
        parentName: parent.displayName,
        used,
        limit,
        state: quotaState(used, limit, QUOTA_NEAR_CHILD),
        remaining: remainingOf(used, limit),
        over: overOf(used, limit),
      };
    }),
  }));

  const capByParent: OverviewCapRow[] = parents.map((parent) => {
    const used = usedDaysForParent(entries, parent.id, year);
    return {
      parentId: parent.id,
      parentName: parent.displayName,
      used,
      cap,
      state: quotaState(used, cap, QUOTA_NEAR_PARENT),
      remaining: remainingOf(used, cap),
      over: overOf(used, cap),
    };
  });

  return { year, limits, childCards, capByParent, attention: needsAttention(entries, children, year) };
}
