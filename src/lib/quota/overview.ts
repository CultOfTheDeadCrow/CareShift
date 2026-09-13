// The pure Overview view-model builder (D-03). Takes the already-loaded
// entries/children/parents lists plus the resolved limits for the viewed year
// and returns a plain object the route only renders — all quota arithmetic
// lives here and in its siblings (dateRange, usedDays, yearConfig); the UI
// never re-derives it (Pitfall 4).
import type { Child, Entry, Parent } from '../../api/types';
import { QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT, overOf, quotaState, remainingOf } from './state';
import type { QuotaState } from './state';
import { usedDays, usedDaysForParent } from './usedDays';
import type { ResolvedLimits } from './yearConfig';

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

  return { year, limits, childCards, capByParent };
}
