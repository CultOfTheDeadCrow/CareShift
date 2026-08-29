// Pure view-state rules for the Children screen (WR-01). Kept out of the route
// component — and out of the api layer — so the "a failed refetch must not blank
// an already-loaded list" decision is unit-tested in isolation, following the
// src/lib/childDisplay.ts + childDisplay.test.ts pattern. No React imports.

export interface ChildrenQueryState {
  /** The query has never resolved (first load in flight, nothing cached). */
  isPending: boolean;
  /** The most recent fetch settled in error. */
  isError: boolean;
  /**
   * There is data to render. Compute this as `data !== undefined` at the call
   * site — an empty array is data (a household with zero children), not absence.
   */
  hasData: boolean;
}

export type ChildrenView =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; refetchFailed: boolean };

/**
 * Decide what the Children screen renders, in this order:
 *   1. If there is data, it is always `ready`. `refetchFailed` mirrors
 *      `isError`, so a failed background refetch shows a non-destructive banner
 *      while the cached list stays on screen.
 *   2. Otherwise, a settled error with nothing cached is a hard `error` — the
 *      only state that may hide the list.
 *   3. Otherwise `loading` (covers both a genuine first load and the
 *      defensive not-pending / not-error / no-data case).
 */
export function childrenView(state: ChildrenQueryState): ChildrenView {
  if (state.hasData) {
    return { status: 'ready', refetchFailed: state.isError };
  }
  if (state.isError) {
    return { status: 'error' };
  }
  return { status: 'loading' };
}
