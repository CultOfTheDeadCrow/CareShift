// Pure overlap predicate for a sick-day episode (LOG-09 / D-23 / D-24 / D-25).
//
// Two inclusive "YYYY-MM-DD" ranges clash when neither ends before the other
// begins — a direct lexical comparison of the zero-padded strings, never a Date
// object (Pitfall 2). Scope is SAME CHILD, ANY PARENT (D-24): a same-day episode
// for a different child is independent and never warns. The episode being
// edited is skipped by id so an edit never clashes with itself.
//
// The input is the already-loaded entries list; this function runs nothing of
// its own. A stale list can miss a clash another device created seconds earlier
// — there is no server-side constraint and D-25 accepts this for a two-person
// household.
import type { Entry } from '../api/types';

export interface OverlapCandidate {
  /** Present on an edit; absent on a create. When present, the matching stored
   *  episode is skipped (an edit never clashes with itself). */
  id?: string;
  childId: string;
  startDate: string;
  endDate: string;
}

/**
 * The first stored episode that clashes with `candidate` — same child, any
 * parent, inclusive ranges sharing at least one calendar day — or `null`. The
 * returned value is always the EXISTING entry, so the caller can name its parent
 * and dates in the warning.
 */
export function findOverlap(
  candidate: OverlapCandidate,
  existing: Entry[],
): Entry | null {
  for (const entry of existing) {
    if (candidate.id !== undefined && entry.id === candidate.id) continue;
    if (entry.childId !== candidate.childId) continue;
    if (candidate.startDate <= entry.endDate && entry.startDate <= candidate.endDate) {
      return entry;
    }
  }
  return null;
}
