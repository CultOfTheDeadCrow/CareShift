// Pure, DST/TZ-immune inclusive date-range enumeration — the quota engine's
// foundation primitive (D-02, D-01). Every date is produced by pure integer
// Y/M/D arithmetic — never via `new Date(dateString)`, which parses as UTC
// midnight and shifts the day under a non-UTC formatter (Pitfall 2, the same
// "split the string into ints, never new Date(str)" rule as
// src/lib/entryDisplay.ts). The co-located test runs under `npm run test:tz`
// (TZ=America/Los_Angeles) as well as the host timezone.
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Hard iteration ceiling so a pathological multi-decade range cannot hang the
// render loop (T-03-02).
const MAX_ITERATIONS = 100_000;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  return month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];
}

interface Ymd {
  year: number;
  month: number;
  day: number;
}

function parse(value: string): Ymd | null {
  const parts = value.split('-');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts.map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  // WR-03: enforce the documented "malformed input" contract — without this,
  // an out-of-range month/day (e.g. month 13) reaches daysInMonth() with an
  // out-of-bounds index, returns undefined, and the loop below never rolls
  // the day counter over, free-running to the iteration ceiling instead of
  // returning [].
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function format(p: Ymd): string {
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/**
 * Every "YYYY-MM-DD" in the inclusive range [start, end], ascending. Pure
 * integer arithmetic — no Date object is ever constructed, so the result is
 * immune to the host timezone and to DST (Pitfall 2/3). Returns [] for a
 * reversed range (end < start) and for a malformed input. Carries a hard
 * 100000-iteration ceiling so a pathological multi-decade range cannot hang
 * the UI (T-03-02).
 */
export function eachYmdInclusive(start: string, end: string): string[] {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return [];
  if (end < start) return [];

  const out: string[] = [];
  let { year, month, day } = a;
  for (let guard = 0; guard < MAX_ITERATIONS; guard++) {
    out.push(format({ year, month, day }));
    if (year === b.year && month === b.month && day === b.day) break;
    day += 1;
    if (day > daysInMonth(year, month)) {
      day = 1;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }
  return out;
}
