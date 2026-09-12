import { describe, expect, it } from 'vitest';

import type { YearConfig } from '../../api/types';
import { resolveYearConfig } from './yearConfig';

function config(over: Partial<YearConfig>): YearConfig {
  return { id: 'yc', year: 2026, perChildLimit: 15, perParentCap: 35, ...over };
}

describe('resolveYearConfig — lazy inheritance (D-16, CONF-03)', () => {
  it('returns null for an empty config list', () => {
    expect(resolveYearConfig([], 2026)).toBeNull();
  });

  it('prefers an exact-year row, marking it not inherited', () => {
    const configs = [
      config({ id: 'a', year: 2025, perChildLimit: 10, perParentCap: 25 }),
      config({ id: 'b', year: 2026, perChildLimit: 15, perParentCap: 35 }),
    ];
    expect(resolveYearConfig(configs, 2026)).toEqual({
      perChildLimit: 15,
      perParentCap: 35,
      sourceYear: 2026,
      isInherited: false,
    });
  });

  it('inherits the most recent prior row when the exact year has none', () => {
    const configs = [config({ id: 'a', year: 2025, perChildLimit: 10, perParentCap: 25 })];
    expect(resolveYearConfig(configs, 2026)).toEqual({
      perChildLimit: 10,
      perParentCap: 25,
      sourceYear: 2025,
      isInherited: true,
    });
  });

  it('falls back to the earliest row overall when the viewed year predates every row (A2)', () => {
    const configs = [
      config({ id: 'a', year: 2026, perChildLimit: 15, perParentCap: 35 }),
      config({ id: 'b', year: 2028, perChildLimit: 10, perParentCap: 25 }),
    ];
    expect(resolveYearConfig(configs, 2020)).toEqual({
      perChildLimit: 15,
      perParentCap: 35,
      sourceYear: 2026,
      isInherited: true,
    });
  });
});
