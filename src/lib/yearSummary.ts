// Pure per-child grouping and plain-text rendering for the year summary
// export (EXP-01 / EXP-02). No React import, co-located test — the
// src/lib/historyFilter.ts precedent.
//
// Year filtering is a four-character string-prefix comparison
// (`startDate.slice(0, 4) === year`) — never a date object built from a
// stored "YYYY-MM-DD" value (Pitfall 2, entryDisplay.ts header rule).
//
// The free-text `comment` field on Entry is deliberately excluded from every
// output this module produces — a printed/shared Krankenkasse record is
// exactly where a private note about a child's illness would do the most
// damage (T-04-18). This module never reads `entry.comment`.
import type { Child, Entry } from '../api/types';
import { dayCount, formatDateRange } from './entryDisplay';
import { NOTE_OPTIONS, SUBMISSION_OPTIONS } from './entryStatus';

export interface YearSummaryRow {
  entryId: string;
  dateRange: string;
  days: number;
  parentName: string;
  noteLabel: string;
  submissionLabel: string;
}

export interface YearSummaryGroup {
  childId: string;
  childName: string;
  rows: YearSummaryRow[];
  totalDays: number;
}

function label(
  options: typeof NOTE_OPTIONS | typeof SUBMISSION_OPTIONS,
  value: string,
): string {
  return options.find((o) => o.value === value)?.badgeLabel ?? value;
}

/**
 * Every episode for `year`, grouped by child in `children`'s own order. A
 * child with zero entries that year is omitted from the result entirely —
 * never returned with an empty `rows` array (04-UI-SPEC). Rows within a
 * child are ordered by `startDate` ascending, then `entryId` ascending (the
 * pinned, stable secondary key for two episodes sharing a start date).
 * Reuses `formatDateRange`/`dayCount` (src/lib/entryDisplay.ts) and the
 * status badge labels (src/lib/entryStatus.ts) — no new formatting logic,
 * and `src/lib/entryOverlap.ts` already rejects overlapping episodes for the
 * same child at entry time, so rows are never merged or de-duplicated here.
 */
export function buildYearSummary(
  entries: Entry[],
  children: Child[],
  parentNameOf: (parentId: string) => string,
  year: string,
): YearSummaryGroup[] {
  const forYear = entries.filter((e) => e.startDate.slice(0, 4) === year);

  const groups: YearSummaryGroup[] = [];
  for (const child of children) {
    const rows = forYear
      .filter((e) => e.childId === child.id)
      .slice()
      .sort((a, b) => {
        if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      })
      .map((e) => ({
        entryId: e.id,
        dateRange: formatDateRange(e.startDate, e.endDate),
        days: dayCount(e.startDate, e.endDate),
        parentName: parentNameOf(e.parentId),
        noteLabel: label(NOTE_OPTIONS, e.noteStatus),
        submissionLabel: label(SUBMISSION_OPTIONS, e.submissionStatus),
      }));

    if (rows.length === 0) continue;

    groups.push({
      childId: child.id,
      childName: child.name,
      rows,
      totalDays: rows.reduce((sum, r) => sum + r.days, 0),
    });
  }

  return groups;
}

/**
 * A plain-text rendering of `groups` for the Share action — no HTML markup,
 * no tabs-as-columns alignment tricks a share target could mangle, and no
 * `comment` field. Returns a single short line naming the year when `groups`
 * is empty rather than throwing.
 */
export function yearSummaryText(groups: YearSummaryGroup[], year: string): string {
  const lines: string[] = [`Year summary — ${year}`];

  if (groups.length === 0) {
    lines.push('', 'Nothing was logged for this year yet.');
    return lines.join('\n');
  }

  for (const group of groups) {
    lines.push('', group.childName);
    for (const row of group.rows) {
      lines.push(
        `${row.dateRange} — ${row.days} day(s) — ${row.parentName} — ${row.noteLabel} — ${row.submissionLabel}`,
      );
    }
    lines.push(`Total: ${group.totalDays} day(s)`);
  }

  return lines.join('\n');
}
