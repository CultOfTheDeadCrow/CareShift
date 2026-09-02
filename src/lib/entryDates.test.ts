import { afterEach, describe, expect, it, vi } from 'vitest';

import { validateEntryDates } from './entryDates';

// This file must pass under `npm run test:tz` (TZ=America/Los_Angeles) as well
// as the host timezone. `validateEntryDates` compares the first four characters
// of the two date strings and never constructs a Date from an argument, so the
// timezone cannot move a result.

const EDIT = { enforceCurrentYear: false };

describe('validateEntryDates — ordering and the cross-year rule (LOG-05)', () => {
  it('returns null for an ordinary multi-day range inside one year', () => {
    expect(validateEntryDates('2026-03-04', '2026-03-06', EDIT)).toBeNull();
  });

  it('returns end-before-start when the last day precedes the first', () => {
    expect(validateEntryDates('2026-03-05', '2026-03-04', EDIT)).toEqual({
      code: 'end_before_start',
    });
  });

  it('evaluates end-before-start BEFORE the year rule (deterministic message)', () => {
    // reversed AND spanning a year boundary -> the reversed-range code wins
    expect(validateEntryDates('2027-01-01', '2026-12-31', EDIT)).toEqual({
      code: 'end_before_start',
    });
  });

  it('returns cross-year one step either side of 31 December', () => {
    expect(validateEntryDates('2026-12-31', '2027-01-01', EDIT)).toEqual({
      code: 'cross_year',
    });
  });

  it('returns cross-year for two years that merely touch', () => {
    expect(validateEntryDates('2026-12-30', '2027-01-02', EDIT)).toEqual({
      code: 'cross_year',
    });
  });

  it('returns null for a single 31 December day (mirrored end)', () => {
    expect(validateEntryDates('2026-12-31', '2026-12-31', EDIT)).toBeNull();
  });

  it('returns null for a single ordinary day', () => {
    expect(validateEntryDates('2026-03-04', '2026-03-04', EDIT)).toBeNull();
  });
});

describe('validateEntryDates — current-year bound (LOG-04 / D-10)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function freezeYear(year: number) {
    vi.useFakeTimers();
    // local-time construction (no trailing Z) so the frozen wall-clock year is
    // `year` regardless of the host timezone
    vi.setSystemTime(new Date(`${year}-06-15T12:00:00`));
  }

  it('rejects a new episode in another year, carrying the current year', () => {
    freezeYear(2026);
    expect(
      validateEntryDates('2025-06-01', '2025-06-02', { enforceCurrentYear: true }),
    ).toEqual({ code: 'outside_current_year', year: '2026' });
  });

  it('accepts a backfill earlier in the current year', () => {
    freezeYear(2026);
    expect(
      validateEntryDates('2026-01-02', '2026-01-03', { enforceCurrentYear: true }),
    ).toBeNull();
  });

  it('does not apply the bound in edit mode (a past-year episode stays editable)', () => {
    freezeYear(2026);
    expect(
      validateEntryDates('2025-06-01', '2025-06-02', { enforceCurrentYear: false }),
    ).toBeNull();
  });
});

describe('validateEntryDates — precision (no Date from a stored value)', () => {
  it('compares only the first four characters for the year check', () => {
    // same four-character prefix -> not cross-year even though days differ
    expect(validateEntryDates('2026-01-01', '2026-12-31', EDIT)).toBeNull();
  });
});
