// Pure pre-save over-limit predicate (QUOTA-07, D-11). Structural sibling of
// src/lib/entryOverlap.ts: takes the already-loaded entries list plus the
// candidate save, performs no fetch of its own, and returns a hit or null.
//
// The verdict always comes from src/lib/quota/state.ts's quotaState/overOf —
// never an inline comparison (D-03/D-04, Pitfall 4) — so the over -> at_limit
// -> near -> ok precedence exists in exactly one place in the codebase.
//
// A meter is only populated on the hit when the candidate NEWLY crosses into
// `over` (folded state is 'over' AND the unfolded state was not already
// 'over') — a parent already over the limit before this save, whose candidate
// does not increase the distinct-date count, returns null. This module
// returns ids and integers only; it never resolves a display name or emits a
// copy string — all wording belongs to the screen that renders the hit.
import type { Entry } from '../../api/types';
import { usedDays, usedDaysForParent } from './usedDays';
import { quotaState, overOf, QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT } from './state';
import type { ResolvedLimits } from './yearConfig';

export interface OverLimitCandidate {
  /** Present on an edit; absent on a create. When present, the matching
   *  stored episode is replaced (folded), not duplicated. */
  id?: string;
  childId: string;
  parentId: string;
  startDate: string;
  endDate: string;
}

export interface OverLimitMeter {
  used: number;
  limit: number;
  over: number;
}

export interface OverLimitHit {
  year: string;
  parentId: string;
  childId: string;
  /** Populated only when the candidate newly crosses the per-child limit. */
  child: OverLimitMeter | null;
  /** Populated only when the candidate newly crosses the per-parent cap. */
  cap: OverLimitMeter | null;
}

/** Fold the candidate into `entries`: replace-by-id on edit, append on
 *  create. The synthetic entry carries only the fields the counting
 *  functions read (D-01/D-03) — status fields are irrelevant to a day count
 *  and are filled with harmless defaults. */
function foldCandidate(candidate: OverLimitCandidate, entries: Entry[]): Entry[] {
  const folded: Entry = {
    id: candidate.id ?? '__over-limit-candidate__',
    childId: candidate.childId,
    parentId: candidate.parentId,
    startDate: candidate.startDate,
    endDate: candidate.endDate,
    noteStatus: 'not_needed',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '',
    updatedAt: '',
  };
  if (candidate.id !== undefined) {
    return entries.map((entry) => (entry.id === candidate.id ? folded : entry));
  }
  return [...entries, folded];
}

/**
 * Does saving `candidate` newly cross the per-child limit or the per-parent
 * cap for its affected year? Returns `null` when `limits` is `null` (an
 * unconfigured year never fires the gate) or when neither meter is newly
 * crossed. The affected year is `candidate.startDate.slice(0, 4)` — a string
 * prefix, never a Date built from a stored string (D-02); Phase 2 already
 * rejects cross-year ranges, so a candidate has exactly one affected year.
 */
export function findOverLimit(
  candidate: OverLimitCandidate,
  entries: Entry[],
  limits: ResolvedLimits | null,
): OverLimitHit | null {
  if (!limits) return null;

  const year = candidate.startDate.slice(0, 4);
  const folded = foldCandidate(candidate, entries);

  const foldedChildUsed = usedDays(folded, candidate.parentId, candidate.childId, year);
  const unfoldedChildUsed = usedDays(entries, candidate.parentId, candidate.childId, year);
  const foldedCapUsed = usedDaysForParent(folded, candidate.parentId, year);
  const unfoldedCapUsed = usedDaysForParent(entries, candidate.parentId, year);

  const foldedChildState = quotaState(foldedChildUsed, limits.perChildLimit, QUOTA_NEAR_CHILD);
  const unfoldedChildState = quotaState(unfoldedChildUsed, limits.perChildLimit, QUOTA_NEAR_CHILD);
  const foldedCapState = quotaState(foldedCapUsed, limits.perParentCap, QUOTA_NEAR_PARENT);
  const unfoldedCapState = quotaState(unfoldedCapUsed, limits.perParentCap, QUOTA_NEAR_PARENT);

  const child: OverLimitMeter | null =
    foldedChildState === 'over' && unfoldedChildState !== 'over'
      ? {
          used: foldedChildUsed,
          limit: limits.perChildLimit,
          over: overOf(foldedChildUsed, limits.perChildLimit),
        }
      : null;

  const cap: OverLimitMeter | null =
    foldedCapState === 'over' && unfoldedCapState !== 'over'
      ? {
          used: foldedCapUsed,
          limit: limits.perParentCap,
          over: overOf(foldedCapUsed, limits.perParentCap),
        }
      : null;

  if (!child && !cap) return null;

  return { year, parentId: candidate.parentId, childId: candidate.childId, child, cap };
}
