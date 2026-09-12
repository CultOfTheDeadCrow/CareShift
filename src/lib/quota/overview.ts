// The pure Overview view-model builder (D-03). Takes the already-loaded
// entries/children/parents lists plus the resolved limits for the viewed year
// and returns a plain object the route only renders — all quota arithmetic
// lives here and in its siblings (dateRange, usedDays, yearConfig); the UI
// never re-derives it (Pitfall 4).
import type { Child, Entry, Parent } from '../../api/types';
import { usedDays } from './usedDays';
import type { ResolvedLimits } from './yearConfig';

export interface OverviewCell {
  parentId: string;
  parentName: string;
  used: number;
  limit: number;
}

export interface OverviewChildCard {
  childId: string;
  childName: string;
  archived: boolean;
  cells: OverviewCell[];
}

export interface OverviewModel {
  year: string;
  limits: ResolvedLimits | null;
  childCards: OverviewChildCard[];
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
 * in the exact order given — deterministic, never re-sorted by figure. When
 * `limits` is null every cell's `limit` is 0 so the screen renders a defined
 * state instead of NaN.
 */
export function buildOverview(input: BuildOverviewInput): OverviewModel {
  const { entries, children, parents, year, limits } = input;
  const limit = limits?.perChildLimit ?? 0;

  const childCards: OverviewChildCard[] = children.map((child) => ({
    childId: child.id,
    childName: child.name,
    archived: child.archivedAt !== null,
    cells: parents.map((parent) => ({
      parentId: parent.id,
      parentName: parent.displayName,
      used: usedDays(entries, parent.id, child.id, year),
      limit,
    })),
  }));

  return { year, limits, childCards };
}
