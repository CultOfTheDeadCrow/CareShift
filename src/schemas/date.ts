// The ymd zod schema and isValidYmd real-calendar-date check (D-11).
//
// Calendar dates are stored as "YYYY-MM-DD" strings end to end. This module
// is the single source of truth for validating that shape AND that the
// string names a date that actually exists on the calendar.
import { z } from 'zod';

const YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidYmd(s: string): boolean {
  if (!YMD_PATTERN.test(s)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = s.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Round-trip through a UTC date construction and compare the components
  // back — this is what catches "2025-02-29" (JS's Date would otherwise
  // silently normalize it to 2025-03-01) without pulling in a date library.
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const ymd = z
  .string()
  .regex(YMD_PATTERN, 'Expected a "YYYY-MM-DD" date string')
  .refine(isValidYmd, 'Not a real calendar date');
