// Pure filter + year-option derivation for the History list (LOG-08 / D-17 /
// D-18). No React import, co-located test — the src/lib/childrenViewState.ts
// precedent.
//
// The list order is authoritative from the server sort (`-start_date,id`, plan
// 02-01): filterEntries only ever removes rows, never reorders them, so applying
// a filter can never change which episode is newest.
import type { Entry } from '../api/types';

/** The "all" option value for the child and parent selects. The year select
 *  always carries a concrete year, so it has no sentinel. */
export const FILTER_ALL = 'all';

export interface HistoryFilters {
  /** A child id, or FILTER_ALL. */
  childId: string;
  /** A parent id, or FILTER_ALL. */
  parentId: string;
  /** A concrete four-digit year string — always narrows. */
  year: string;
}

/** The first four characters of a "YYYY-MM-DD" start date — the episode's year,
 *  read as a string prefix and never via a Date object (Pitfall 2). */
function startYear(entry: Entry): string {
  return entry.startDate.slice(0, 4);
}

/**
 * The subset of `entries` matching all three filters, in the same relative order
 * as the input. The year filter always narrows; a FILTER_ALL child or parent
 * matches every value. Returns a new array; an empty input yields an empty
 * array and never throws.
 */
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

/**
 * The year select's options: every year that has at least one episode, plus
 * `currentYear`, de-duplicated and sorted descending (newest first). With no
 * entries this is exactly `[currentYear]`.
 */
export function yearOptions(entries: Entry[], currentYear: string): string[] {
  const years = new Set<string>([currentYear]);
  for (const entry of entries) {
    const year = startYear(entry);
    if (year) years.add(year);
  }
  return [...years].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}
