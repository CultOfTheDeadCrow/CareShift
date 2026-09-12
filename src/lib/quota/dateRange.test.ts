import { describe, expect, it } from 'vitest';

import { eachYmdInclusive } from './dateRange';

// This file must pass under `npm run test:tz` (TZ=America/Los_Angeles) as well
// as the host timezone. eachYmdInclusive is pure integer Y/M/D arithmetic and
// never constructs a Date from a stored string, so the timezone cannot move a
// result (Pitfall 2/3).

describe('eachYmdInclusive — DST boundaries (Pitfall 3)', () => {
  it('enumerates every day with no gap or duplicate across the 29 Mar 2026 spring-forward', () => {
    expect(eachYmdInclusive('2026-03-29', '2026-03-30')).toEqual([
      '2026-03-29',
      '2026-03-30',
    ]);
  });

  it('enumerates every day with no gap or duplicate across the 25 Oct 2026 fall-back', () => {
    expect(eachYmdInclusive('2026-10-24', '2026-10-26')).toEqual([
      '2026-10-24',
      '2026-10-25',
      '2026-10-26',
    ]);
  });
});

describe('eachYmdInclusive — calendar arithmetic', () => {
  it('includes the leap day when the range spans 29 Feb', () => {
    expect(eachYmdInclusive('2028-02-27', '2028-03-01')).toEqual([
      '2028-02-27',
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  it('returns a single element for a single-day range', () => {
    expect(eachYmdInclusive('2026-03-04', '2026-03-04')).toEqual(['2026-03-04']);
  });

  it('returns [] for a reversed range', () => {
    expect(eachYmdInclusive('2026-05-02', '2026-05-01')).toEqual([]);
  });

  it('returns [] for a malformed start or end', () => {
    expect(eachYmdInclusive('not-a-date', '2026-05-01')).toEqual([]);
    expect(eachYmdInclusive('2026-05-01', 'also-bad')).toEqual([]);
  });
});
