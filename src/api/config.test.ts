import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stub the SDK seam only — same shape as children.test.ts/entries.test.ts.
const h = vi.hoisted(() => ({
  getList: vi.fn(),
  getFirstListItem: vi.fn(),
  getFullList: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('./client', () => ({
  pb: {
    collection: () => ({
      getList: h.getList,
      getFirstListItem: h.getFirstListItem,
      getFullList: h.getFullList,
      create: h.create,
      update: h.update,
    }),
    filter: (expr: string, params: Record<string, unknown>) =>
      expr.replace(/\{:(\w+)\}/g, (_match, key: string) => String(params[key])),
  },
}));

import { renameParent, upsertYearConfig } from './config';

const rawYearConfig = (over: Record<string, unknown> = {}) => ({
  collectionId: 'yc',
  collectionName: 'year_configs',
  id: 'row2026',
  year: 2026,
  per_child_limit: 15,
  per_parent_cap: 35,
  created: '2026-08-29 12:00:00.000Z',
  updated: '2026-08-29 12:00:00.000Z',
  ...over,
});

const rawParent = (over: Record<string, unknown> = {}) => ({
  collectionId: 'p',
  collectionName: 'parents',
  id: 'p1',
  display_name: 'Anna',
  ...over,
});

const notFoundError = { status: 404, response: {}, isAbort: false };

const duplicateYearError = {
  status: 400,
  response: { data: { year: { code: 'validation_not_unique' } }, status: 400 },
  isAbort: false,
};

beforeEach(() => {
  h.getList.mockReset();
  h.getFirstListItem.mockReset();
  h.getFullList.mockReset();
  h.create.mockReset();
  h.update.mockReset();
});

describe('upsertYearConfig', () => {
  it('with an existing row for the year, issues an update against that row and no create', async () => {
    h.getFirstListItem.mockResolvedValue(rawYearConfig());
    h.update.mockResolvedValue(rawYearConfig({ per_child_limit: 12, per_parent_cap: 30 }));

    const result = await upsertYearConfig(2026, { perChildLimit: 12, perParentCap: 30 });

    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.update).toHaveBeenCalledWith('row2026', {
      year: 2026,
      per_child_limit: 12,
      per_parent_cap: 30,
    });
    expect(h.create).not.toHaveBeenCalled();
    expect(result.perChildLimit).toBe(12);
  });

  it('with no row for the year, issues a create', async () => {
    h.getFirstListItem.mockRejectedValue(notFoundError);
    h.create.mockResolvedValue(rawYearConfig({ id: 'row2027', year: 2027 }));

    await upsertYearConfig(2027, { perChildLimit: 15, perParentCap: 35 });

    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.create).toHaveBeenCalledWith({
      year: 2027,
      per_child_limit: 15,
      per_parent_cap: 35,
    });
    expect(h.update).not.toHaveBeenCalled();
  });

  it('recovers a duplicate-year create rejection by re-reading the row and updating it', async () => {
    h.getFirstListItem
      .mockRejectedValueOnce(notFoundError) // getYearConfig's own probe: no row yet
      .mockResolvedValueOnce(rawYearConfig({ id: 'row2026-race' })); // the recovery re-read
    h.create.mockRejectedValue(duplicateYearError);
    h.update.mockResolvedValue(rawYearConfig({ id: 'row2026-race', per_child_limit: 15, per_parent_cap: 35 }));

    const result = await upsertYearConfig(2026, { perChildLimit: 15, perParentCap: 35 });

    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.update).toHaveBeenCalledTimes(1);
    expect(h.update).toHaveBeenCalledWith('row2026-race', {
      year: 2026,
      per_child_limit: 15,
      per_parent_cap: 35,
    });
    expect(result.id).toBe('row2026-race');
  });

  it('touches exactly the one row for the requested year — a call for 2027 issues no request referencing 2026', async () => {
    h.getFirstListItem.mockRejectedValue(notFoundError);
    h.create.mockResolvedValue(rawYearConfig({ id: 'row2027', year: 2027 }));

    await upsertYearConfig(2027, { perChildLimit: 15, perParentCap: 35 });

    const createBody = h.create.mock.calls[0][0];
    expect(createBody.year).toBe(2027);
    expect(h.getFirstListItem).toHaveBeenCalledTimes(1);
    const [filterArg] = h.getFirstListItem.mock.calls[0];
    expect(filterArg).toContain('2027');
    expect(filterArg).not.toContain('2026');
  });

  it('rejects invalid input before touching the SDK', async () => {
    await expect(upsertYearConfig(2026, { perChildLimit: -1, perParentCap: 35 })).rejects.toBeTruthy();
    expect(h.getFirstListItem).not.toHaveBeenCalled();
    expect(h.create).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
  });

  it('never issues a delete', async () => {
    h.getFirstListItem.mockResolvedValue(rawYearConfig());
    h.update.mockResolvedValue(rawYearConfig());
    await upsertYearConfig(2026, { perChildLimit: 15, perParentCap: 35 });
    // Only getList/getFirstListItem/getFullList/create/update are stubbed at
    // all — no delete function exists on the mocked collection object, so an
    // attempted call would throw synchronously rather than silently no-op.
    expect(h.create).not.toHaveBeenCalled();
  });
});

describe('renameParent', () => {
  it('issues a single-field update of display_name', async () => {
    h.update.mockResolvedValue(rawParent({ display_name: 'Annika' }));
    const result = await renameParent('p1', '  Annika  ');
    expect(h.update).toHaveBeenCalledWith('p1', { display_name: 'Annika' });
    expect(result).toEqual({ id: 'p1', displayName: 'Annika' });
  });

  it('rejects an empty name before touching the SDK', async () => {
    await expect(renameParent('p1', '   ')).rejects.toBeTruthy();
    expect(h.update).not.toHaveBeenCalled();
  });
});
