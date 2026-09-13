// zod validation for a year's two limit numbers (CONF-01, CONF-02). Both
// fields share the single verbatim message
// "Enter a whole number from 0 to 366." across every failing branch (missing,
// non-integer, too low, too high) so the Settings form shows one consistent
// string (03-UI-SPEC Copywriting Contract) — the HTML min/max attributes on
// the <input> are a keyboard convenience only, this schema is the real gate.
// LIMIT_MAX is 366 because a calendar year has at most 366 days; a value
// above that is meaningless and would distort the grid (T-03-16).
import { z } from 'zod';

export const LIMIT_MIN = 0;
export const LIMIT_MAX = 366;

const LIMIT_MESSAGE = 'Enter a whole number from 0 to 366.';

const limit = z
  .number({ error: () => LIMIT_MESSAGE })
  .int(LIMIT_MESSAGE)
  .min(LIMIT_MIN, LIMIT_MESSAGE)
  .max(LIMIT_MAX, LIMIT_MESSAGE);

// The two fields are independent — setting both to the same value is valid
// and produces two separate output properties (QUOTA-01/QUOTA-02 stay
// separately tracked; this schema never merges or conflates them).
export const yearConfigInput = z.object({
  perChildLimit: limit,
  perParentCap: limit,
});

export type YearConfigInput = z.infer<typeof yearConfigInput>;
