// STUB (RED) — see src/api/map.test.ts
import type { Child, Parent, YearConfig } from './types';

type Recordish = Record<string, unknown>;

export function mapChildRecord(_record: Recordish): Child {
  return { id: '', name: '', birthDate: null, archivedAt: null, createdAt: '', updatedAt: '' };
}
export function mapParentRecord(_record: Recordish): Parent {
  return { id: '', displayName: '' };
}
export function mapYearConfigRecord(_record: Recordish): YearConfig {
  return { id: '', year: 0, perChildLimit: 0, perParentCap: 0 };
}
