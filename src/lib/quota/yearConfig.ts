// Lazy year-config resolution (CONF-03, D-16). Viewing a year with no
// year_configs row never creates one — a row is written only when the user
// saves in Settings (plan 03-05). This module only reads the already-loaded
// configs list and picks the right numbers for the viewed year.
import type { YearConfig } from '../../api/types';

export interface ResolvedLimits {
  perChildLimit: number;
  perParentCap: number;
  /** The year_configs row actually used — equals the requested year unless
   *  isInherited is true. */
  sourceYear: number;
  /** True when the requested year had no row of its own and the numbers were
   *  carried forward from (or back to) a different year's row. */
  isInherited: boolean;
}

/**
 * Resolve the limits for `year` from the already-loaded `configs` list.
 * Returns null when the list is empty (nothing to show at all — the caller
 * renders a defined empty state rather than NaN limits).
 *
 * Preference order: the exact-year row (isInherited: false); otherwise the
 * most recent row whose year is strictly before the requested year
 * (isInherited: true); otherwise, when the viewed year predates every row
 * (Assumption A2), the earliest row overall (isInherited: true).
 */
export function resolveYearConfig(configs: YearConfig[], year: number): ResolvedLimits | null {
  if (configs.length === 0) return null;

  const exact = configs.find((c) => c.year === year);
  if (exact) {
    return {
      perChildLimit: exact.perChildLimit,
      perParentCap: exact.perParentCap,
      sourceYear: year,
      isInherited: false,
    };
  }

  const priors = configs.filter((c) => c.year < year).sort((a, b) => b.year - a.year);
  const pick = priors[0] ?? [...configs].sort((a, b) => a.year - b.year)[0];
  return {
    perChildLimit: pick.perChildLimit,
    perParentCap: pick.perParentCap,
    sourceYear: pick.year,
    isInherited: true,
  };
}
