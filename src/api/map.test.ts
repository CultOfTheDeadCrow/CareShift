import { describe, expect, it } from 'vitest';

import { mapChildRecord, mapParentRecord, mapYearConfigRecord } from './map';

// A raw PocketBase record carries collection metadata (collectionId,
// collectionName) and snake_case columns; the `date` field type returns a full
// datetime even for a value written as "YYYY-MM-DD". The mappers are the single
// place that translation happens (D-04, D-11, D-13).
const rawChild = {
  collectionId: 'pbc_3789154723',
  collectionName: 'children',
  id: 'abc123def456ghi',
  name: 'Åsa 日本語',
  birth_date: '2019-04-25 00:00:00.000Z',
  archived_at: '',
  created: '2026-08-29 12:00:00.000Z',
  updated: '2026-08-29 12:30:00.000Z',
};

describe('mapChildRecord', () => {
  it('camel-cases the fields and keeps the id/name/timestamps', () => {
    const child = mapChildRecord(rawChild);
    expect(child).toEqual({
      id: 'abc123def456ghi',
      name: 'Åsa 日本語',
      birthDate: '2019-04-25',
      archivedAt: null,
      createdAt: '2026-08-29 12:00:00.000Z',
      updatedAt: '2026-08-29 12:30:00.000Z',
    });
  });

  it('never leaks the SDK collection metadata fields', () => {
    const child = mapChildRecord(rawChild) as unknown as Record<string, unknown>;
    expect('collectionId' in child).toBe(false);
    expect('collectionName' in child).toBe(false);
    expect('birth_date' in child).toBe(false);
    expect('archived_at' in child).toBe(false);
  });

  it('normalises an empty-string birthdate and archive date to null (never "")', () => {
    const child = mapChildRecord({ ...rawChild, birth_date: '', archived_at: '' });
    expect(child.birthDate).toBeNull();
    expect(child.archivedAt).toBeNull();
  });

  it('strips a time component off a stored archive date', () => {
    const child = mapChildRecord({ ...rawChild, archived_at: '2026-08-29 00:00:00.000Z' });
    expect(child.archivedAt).toBe('2026-08-29');
  });
});

describe('mapParentRecord', () => {
  it('maps display_name to displayName and keeps only id + displayName', () => {
    const parent = mapParentRecord({
      collectionId: 'x',
      collectionName: 'parents',
      id: 'parent000000001',
      display_name: 'Parent 1',
      created: 'c',
      updated: 'u',
    });
    expect(parent).toEqual({ id: 'parent000000001', displayName: 'Parent 1' });
  });
});

describe('mapYearConfigRecord', () => {
  it('maps the snake_case limit columns to camelCase numbers', () => {
    const cfg = mapYearConfigRecord({
      collectionId: 'x',
      collectionName: 'year_configs',
      id: 'ycid0000000000x',
      year: 2026,
      per_child_limit: 15,
      per_parent_cap: 35,
      created: 'c',
      updated: 'u',
    });
    expect(cfg).toEqual({ id: 'ycid0000000000x', year: 2026, perChildLimit: 15, perParentCap: 35 });
  });
});
