import { describe, expect, it } from 'vitest';

import type { Entry, YearConfig } from '../../api/types';
import { overviewYearOptions } from './yearOptions';

function entry(over: Partial<Entry>): Entry {
  return {
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-02',
    endDate: '2026-03-02',
    noteStatus: 'not_needed',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

function config(over: Partial<YearConfig>): YearConfig {
  return { id: 'yc1', year: 2026, perChildLimit: 15, perParentCap: 35, ...over };
}

describe('overviewYearOptions — the descending union of episode years, config years and the current year (D-09)', () => {
  it('returns exactly [currentYear] with no entries and no configs', () => {
    expect(overviewYearOptions([], [], '2026')).toEqual(['2026']);
  });

  it('unions episode years, config years and currentYear, descending and de-duplicated', () => {
    const entries = [entry({ startDate: '2025-03-01' }), entry({ startDate: '2026-03-01' })];
    const configs = [config({ year: 2027 })];

    expect(overviewYearOptions(entries, configs, '2026')).toEqual(['2027', '2026', '2025']);
  });

  it('includes currentYear even when nothing else references it', () => {
    const entries = [entry({ startDate: '2025-01-01' })];
    expect(overviewYearOptions(entries, [], '2026')).toEqual(['2026', '2025']);
  });

  it('collapses a year present in both entries and configs to a single entry', () => {
    const entries = [entry({ startDate: '2026-01-01' })];
    const configs = [config({ year: 2026 })];
    expect(overviewYearOptions(entries, configs, '2026')).toEqual(['2026']);
  });

  it('returns every element as a four-character year string', () => {
    const entries = [entry({ startDate: '2025-01-01' })];
    const configs = [config({ year: 2027 })];
    const years = overviewYearOptions(entries, configs, '2026');
    for (const year of years) {
      expect(year).toMatch(/^\d{4}$/);
    }
  });
});
