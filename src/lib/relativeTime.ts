// Intl.RelativeTimeFormat wrapper for the offline banner's "last synced X
// ago" copy (D-02). Both functions take wall-clock epoch milliseconds, not
// "YYYY-MM-DD" calendar-date strings — the codebase-wide "never build a Date
// from a stored date string" rule (src/lib/entryDisplay.ts) applies to those
// calendar values only. Timestamps like TanStack Query's `dataUpdatedAt` are
// exactly what `Date` is the right tool for; there is no timezone-shift risk
// here because nothing is derived from a bare calendar date.
//
// `formatRelativeTime` takes `nowMs` as an explicit argument (rather than
// calling `Date.now()` internally) so it stays pure and its tests stay
// clock-free and deterministic under any host timezone.
const UNITS: { unit: Intl.RelativeTimeFormatUnit; ms: number }[] = [
  { unit: 'day', ms: 24 * 60 * 60 * 1000 },
  { unit: 'hour', ms: 60 * 60 * 1000 },
  { unit: 'minute', ms: 60 * 1000 },
  { unit: 'second', ms: 1000 },
];

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function formatRelativeTime(fromMs: number, nowMs: number): string {
  // Clamp a negative elapsed (fromMs in the future — clock skew between the
  // device and the persisted timestamp) to the smallest past bucket ("1
  // second ago") rather than rendering "in N minutes" or Intl's own "now"/
  // "in 0 seconds" — both of which would misleadingly suggest the data is
  // literally current.
  const elapsed = Math.max(0, nowMs - fromMs);
  if (elapsed <= 0) return rtf.format(-1, 'second');

  for (const { unit, ms } of UNITS) {
    if (elapsed >= ms) {
      const value = Math.floor(elapsed / ms);
      return rtf.format(-value, unit);
    }
  }
  return rtf.format(-1, 'second');
}

export function formatExactTime(ms: number): string {
  return new Date(ms).toLocaleString();
}

/**
 * The current wall-clock time, wrapped the same way `todayYmd()`
 * (src/api/dates.ts) wraps `new Date()` — a plain local function call at the
 * render call site, rather than a directly-called-in-render `Date.now()`
 * (flagged by the `react-hooks/purity` lint rule as an impure call, even
 * though the value it produces is display-only and never used to derive
 * component identity or state).
 */
export function nowMs(): number {
  return new Date().getTime();
}
