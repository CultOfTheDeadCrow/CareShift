// Distinct-date day counting for the quota engine (D-01, D-03, QUOTA-01/02).
// Both functions build a Set<string> of "YYYY-MM-DD" values — never a sum of
// range lengths — so two overlapping episodes for the same parent+child count
// a shared date once (Pitfall 7/12). No stored counter, no annual reset job
// exists anywhere; every count is derived fresh from the already-loaded
// entries list (QUOTA-04, Pitfall 6).
import type { Entry } from '../../api/types';
import { eachYmdInclusive } from './dateRange';

/**
 * Distinct in-year calendar dates this parent logged for this child. Each
 * enumerated date is bucketed by its OWN four-character year prefix, never by
 * the episode's startDate year (D-01, Pitfall 1) — this stays correct even if
 * the cross-year-episode rejection (Phase 2 LOG-05) ever relaxes.
 */
export function usedDays(
  entries: Entry[],
  parentId: string,
  childId: string,
  year: string,
): number {
  const dates = new Set<string>();
  for (const entry of entries) {
    if (entry.parentId !== parentId || entry.childId !== childId) continue;
    for (const ymd of eachYmdInclusive(entry.startDate, entry.endDate)) {
      if (ymd.slice(0, 4) === year) dates.add(ymd);
    }
  }
  return dates.size;
}

/**
 * Distinct in-year calendar dates this parent logged for ANY child — the
 * per-parent overall-cap figure (QUOTA-02). Per Assumption A1, this unions
 * dates across children, so two children sick on the same day count as one
 * day against the parent's overall cap.
 */
export function usedDaysForParent(entries: Entry[], parentId: string, year: string): number {
  const dates = new Set<string>();
  for (const entry of entries) {
    if (entry.parentId !== parentId) continue;
    for (const ymd of eachYmdInclusive(entry.startDate, entry.endDate)) {
      if (ymd.slice(0, 4) === year) dates.add(ymd);
    }
  }
  return dates.size;
}
