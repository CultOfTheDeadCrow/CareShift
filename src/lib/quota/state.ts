// Quota state derivation (D-04, D-05, ALERT-01/02). The engine computes this
// once here; components only render the result and never re-derive it
// (Pitfall 4) — see src/lib/quota/overview.ts's key_links.
//
// RULE ORDER IS PART OF THE CONTRACT, mirroring src/lib/entryDates.ts's
// convention. The four rules run in this fixed order and the first match
// wins:
//   1. used > limit                    → over
//   2. used === limit                  → at_limit (wins over near even
//                                         though remaining (0) <= threshold)
//   3. limit - used <= nearThreshold   → near
//   4. otherwise                       → ok
// The near comparison is `<=`, never `===`: a multi-day episode can carry
// `remaining` from above the threshold straight past it in one save, and an
// equality check would silently never fire (D-04, Pitfall 4).
export type QuotaState = 'ok' | 'near' | 'at_limit' | 'over';

/** Near-limit threshold OFFSET for a per-child limit (ALERT-01) — not a
 *  limit literal, so it does not trip src/guards/noLimitLiterals.test.ts
 *  (FORBIDDEN_LITERALS is [15, 35] only). */
export const QUOTA_NEAR_CHILD = 3;

/** Near-limit threshold OFFSET for the per-parent overall cap (ALERT-02).
 *  Wider than QUOTA_NEAR_CHILD because the cap is the larger, slower-moving
 *  number (D-05). */
export const QUOTA_NEAR_PARENT = 5;

export function quotaState(used: number, limit: number, nearThreshold: number): QuotaState {
  if (used > limit) return 'over';
  if (used === limit) return 'at_limit';
  if (limit - used <= nearThreshold) return 'near';
  return 'ok';
}

/** Days remaining before the limit, never negative. */
export function remainingOf(used: number, limit: number): number {
  return Math.max(0, limit - used);
}

/** Days over the limit, never negative. */
export function overOf(used: number, limit: number): number {
  return Math.max(0, used - limit);
}
