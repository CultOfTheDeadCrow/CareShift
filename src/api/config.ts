// Read access to the two seeded `parents` rows and a year's `year_configs`
// row. Phase 1 renders neither (D-14 scopes all limits UI to Phase 3) — these
// are shaped now, next to children.ts, so Phase 2 adds src/api/entries.ts
// without a refactor.
import { pb } from './client';
import { isUnauthorized } from './errors';
import { mapParentRecord, mapYearConfigRecord } from './map';
import type { Parent, YearConfig } from './types';

/** The two fixed parent rows, oldest first (stable order — D-15). */
export async function listParents(): Promise<Parent[]> {
  const page = await pb.collection('parents').getList(1, 10, { sort: 'created,id' });
  return page.items.map(mapParentRecord);
}

/** The limits row for a calendar year, or null if none is configured yet. */
export async function getYearConfig(year: number): Promise<YearConfig | null> {
  try {
    const record = await pb
      .collection('year_configs')
      .getFirstListItem(pb.filter('year = {:year}', { year }));
    return mapYearConfigRecord(record);
  } catch (err) {
    if (isUnauthorized(err)) throw err;
    const status = (err as { status?: number })?.status;
    if (status === 404) return null;
    throw err;
  }
}

/**
 * Every year_configs row, ascending by year. Loaded once (there are only a
 * handful of rows) so the lazy inheritance fallback in
 * src/lib/quota/yearConfig.ts can resolve against sibling rows purely
 * client-side (D-16, CONF-03).
 */
export async function listYearConfigs(): Promise<YearConfig[]> {
  const rows = await pb.collection('year_configs').getFullList({ sort: 'year' });
  return rows.map(mapYearConfigRecord);
}
