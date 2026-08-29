// STUB (RED) — read access to the seeded parents and year_configs rows.
// Phase 1 has no UI for either (D-14 scopes limits UI to Phase 3); this is
// shaped now so Phase 2 adds src/api/entries.ts alongside without a refactor.
import type { Parent, YearConfig } from './types';

export async function listParents(): Promise<Parent[]> {
  return [];
}
export async function getYearConfig(_year: number): Promise<YearConfig | null> {
  return null;
}
