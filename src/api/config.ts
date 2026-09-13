// Read and write access to the two seeded `parents` rows and the year-keyed
// `year_configs` rows (D-14, D-15, D-17). This is the ONLY module that
// touches the PocketBase SDK for these two collections — write functions live
// here, never in a hook or a component (T-03-01, src/guards/configApiSurface.test.ts).
// No delete function exists on either collection: `year_configs.deleteRule`
// is deliberately withheld so a year's limits can never be removed from the
// app (CONF-02, ASVS V4).
import { parentNameInput } from '../schemas/parent';
import { yearConfigInput } from '../schemas/yearConfig';
import { pb } from './client';
import { isDuplicateField, isUnauthorized } from './errors';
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

/**
 * Create or update the one `year_configs` row for `year` (CONF-01, CONF-02,
 * D-15). Reads the existing row first with `getYearConfig` (which already
 * returns null on 404): if it exists, this issues an update against that
 * row's id and no create; if not, it issues a create. On a create rejection
 * where `isDuplicateField(err, 'year')` is true — the two-device first-save
 * race the unique `year` index makes possible — it re-reads the row and
 * updates it instead of throwing. This function touches exactly the one row
 * for the requested year: a call for 2027 issues no request that references
 * 2026, which is what makes CONF-02 true by construction. Never issues a
 * delete.
 */
export async function upsertYearConfig(
  year: number,
  input: unknown,
): Promise<YearConfig> {
  const dto = yearConfigInput.parse(input);
  const body = {
    year,
    per_child_limit: dto.perChildLimit,
    per_parent_cap: dto.perParentCap,
  };

  const existing = await getYearConfig(year);
  if (existing) {
    const record = await pb.collection('year_configs').update(existing.id, body);
    return mapYearConfigRecord(record);
  }

  try {
    const record = await pb.collection('year_configs').create(body);
    return mapYearConfigRecord(record);
  } catch (err) {
    if (isDuplicateField(err, 'year')) {
      const raced = await pb
        .collection('year_configs')
        .getFirstListItem(pb.filter('year = {:year}', { year }));
      const record = await pb.collection('year_configs').update(raced.id, body);
      return mapYearConfigRecord(record);
    }
    throw err;
  }
}

/**
 * Rename a parent's display name (D-17). A single-field update, structurally
 * identical to `updateChild` — the grid, the needs-attention rows, and the
 * `/log` parent selector all resolve a parent id to its display name via
 * `useParents`, so a rename propagates to every consumer for free.
 */
export async function renameParent(parentId: string, input: unknown): Promise<Parent> {
  const displayName = parentNameInput.parse(input);
  const record = await pb
    .collection('parents')
    .update(parentId, { display_name: displayName });
  return mapParentRecord(record);
}
