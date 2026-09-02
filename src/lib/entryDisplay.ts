// Pure presentation + counting helpers for a sick-day episode. Every function
// works by splitting the "YYYY-MM-DD" strings into integers — never via
// `new Date(dateString)`, which parses as UTC midnight and shifts the day under
// a non-UTC formatter (Pitfall 2). The co-located test runs under
// `npm run test:tz` (TZ=America/Los_Angeles) as well as the host timezone.
//
// `dayCount` is the primitive Phase 3's quota engine reuses — it is built once,
// here, and correctly across both 2026 daylight-saving transitions.
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// U+2013 EN DASH — the range separator the UI-SPEC Date-range format specifies.
const EN_DASH = '–';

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
  return { year, month, day };
}

/**
 * The number of calendar days in the inclusive range [start, end] (LOG-03).
 * `dayCount('2026-03-04', '2026-03-04')` is 1; a range spanning a daylight-
 * saving transition still returns the plain calendar-day count because
 * `Date.UTC` has no DST. Returns 1 for a malformed or reversed input rather
 * than 0 or a negative — a rendered episode is always at least one day.
 */
export function dayCount(start: string, end: string): number {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return 1;
  const startMs = Date.UTC(a.year, a.month - 1, a.day);
  const endMs = Date.UTC(b.year, b.month - 1, b.day);
  const days = Math.round((endMs - startMs) / 86_400_000) + 1;
  return days < 1 ? 1 : days;
}

/** "1 day" / "3 days" — singular at exactly one (D-16, UI-SPEC). */
export function dayCountLabel(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

function dmy(p: Ymd): string {
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/**
 * The episode's date range in the three UI-SPEC shapes:
 *   single day                  -> "4 Mar 2026"
 *   same month (and year)       -> "3–5 Mar 2026"
 *   same year, different month  -> "28 Feb – 3 Mar 2026"
 * Cross-year ranges cannot exist (rejected at entry, LOG-05).
 */
export function formatDateRange(start: string, end: string): string {
  const a = parse(start);
  const b = parse(end);
  if (!a || !b) return start;

  if (a.year === b.year && a.month === b.month && a.day === b.day) {
    return dmy(a);
  }

  if (a.year === b.year && a.month === b.month) {
    return `${a.day}${EN_DASH}${b.day} ${MONTHS[a.month - 1]} ${a.year}`;
  }

  if (a.year === b.year) {
    return `${a.day} ${MONTHS[a.month - 1]} ${EN_DASH} ${b.day} ${MONTHS[b.month - 1]} ${a.year}`;
  }

  // Defensive — the form rejects a cross-year range before it is stored.
  return `${dmy(a)} ${EN_DASH} ${dmy(b)}`;
}
