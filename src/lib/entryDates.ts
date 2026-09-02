// Pure date-range rules for a sick-day episode (LOG-04, LOG-05, D-10, D-12).
//
// Every check is a direct comparison of the zero-padded "YYYY-MM-DD" strings —
// end < start is a lexical compare, and the year check compares the first four
// characters of each value. No Date object is ever constructed from an argument:
// calendar-date validity is already src/schemas/date.ts's job (`isValidYmd`),
// and building a Date from a stored date string is the timezone bug Phase 1's
// pure-string helpers exist to avoid (Pitfall 2). The co-located test is green
// under `npm run test:tz`.
//
// RULE ORDER IS PART OF THE CONTRACT. The three rules run in this fixed order
// and the first match wins:
//   1. end before start        — the last day cannot precede the first
//   2. cross-year              — the two dates fall in different calendar years
//   3. outside-current-year    — only when opts.enforceCurrentYear: a NEW
//                                episode whose start is not in the current year
// The ordering makes the message a parent sees deterministic when more than one
// rule is broken at once (a reversed range that also spans a year boundary
// reports end-before-start, never cross-year).
import { todayYmd } from '../api/dates';

export type EntryDateError =
  | { code: 'end_before_start' }
  | { code: 'cross_year' }
  | { code: 'outside_current_year'; year: string };

export interface ValidateEntryDatesOptions {
  /**
   * Create mode passes `true` — a new episode must fall in the current calendar
   * year (D-10, LOG-04 backfill is "earlier in the current year"). Edit mode
   * passes `false` so an episode from a past year stays editable.
   */
  enforceCurrentYear: boolean;
}

/**
 * Validate an already-mirrored inclusive `[start, end]` range. The caller mirrors
 * an empty end onto the start before calling, so neither argument is ever "".
 * Returns `null` when the range is acceptable, or the first rule it breaks.
 */
export function validateEntryDates(
  start: string,
  end: string,
  opts: ValidateEntryDatesOptions,
): EntryDateError | null {
  if (end < start) {
    return { code: 'end_before_start' };
  }
  if (start.slice(0, 4) !== end.slice(0, 4)) {
    return { code: 'cross_year' };
  }
  if (opts.enforceCurrentYear) {
    const year = todayYmd().slice(0, 4);
    if (start.slice(0, 4) !== year) {
      return { code: 'outside_current_year', year };
    }
  }
  return null;
}
