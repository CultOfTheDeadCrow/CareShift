// The Overview/Settings year switcher's available-years list (QUOTA-05, D-09).
// Extends the src/lib/historyFilter.ts:yearOptions idiom with a second source
// (year_configs rows) — the union is every year with at least one episode,
// every year with a year_configs row, and the current year, de-duplicated and
// sorted descending. Reads years as string prefixes only; no Date object is
// ever built from a stored date string (D-02).
import type { Entry, YearConfig } from '../../api/types';

/**
 * The year switcher's option list: the descending, de-duplicated union of
 * every entry's start-date year, every year_configs row's year, and
 * `currentYear`. With no entries and no configs this is exactly
 * `[currentYear]`; `currentYear` is always present even when nothing else
 * references it.
 */
export function overviewYearOptions(
  entries: Entry[],
  configs: YearConfig[],
  currentYear: string,
): string[] {
  const years = new Set<string>([currentYear]);
  for (const entry of entries) {
    years.add(entry.startDate.slice(0, 4));
  }
  for (const config of configs) {
    years.add(String(config.year));
  }
  return [...years].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}
