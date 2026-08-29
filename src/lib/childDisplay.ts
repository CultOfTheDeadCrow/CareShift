// Presentation helpers for a child. Kept out of the api layer because they are
// pure formatting for the UI.
import type { Child } from '../api/types';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * "Born 25 Apr 2019" from a "YYYY-MM-DD" string, or null when there is no
 * birthdate. Formatted purely by splitting the string — never via `new Date()`
 * — so it cannot shift a day across a timezone (D-11).
 */
export function bornLine(birthDate: string | null): string | null {
  if (!birthDate) return null;
  const parts = birthDate.split('-');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts;
  const monthName = MONTHS[Number(month) - 1];
  if (!monthName) return null;
  return `Born ${Number(day)} ${monthName} ${year}`;
}

/** Active children: no archive date. */
export function isActive(child: Child): boolean {
  return child.archivedAt === null;
}
