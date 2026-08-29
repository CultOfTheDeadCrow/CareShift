import { beforeEach, describe, expect, it, vi } from 'vitest';

import { todayYmd } from './dates';

// Stub the SDK seam and the id generator. `newRecordId` is pinned so a
// "retried create" uses the same id the first attempt wrote.
const h = vi.hoisted(() => ({
  getList: vi.fn(),
  getOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  fixedId: 'fixedtestid1234',
}));

vi.mock('./client', () => ({
  pb: { collection: () => ({ getList: h.getList, getOne: h.getOne, create: h.create, update: h.update }) },
}));

vi.mock('./ids', () => ({ newRecordId: vi.fn(() => h.fixedId) }));

import { archiveChild, createChild, listChildren, restoreChild, updateChild } from './children';

const rawChild = (over: Record<string, unknown> = {}) => ({
  collectionId: 'c',
  collectionName: 'children',
  id: h.fixedId,
  name: 'Mia',
  birth_date: '',
  archived_at: '',
  created: '2026-08-29 12:00:00.000Z',
  updated: '2026-08-29 12:00:00.000Z',
  ...over,
});

const duplicateIdError = {
  status: 400,
  response: { data: { id: { code: 'validation_not_unique' } }, status: 400 },
  isAbort: false,
};

beforeEach(() => {
  h.getList.mockReset();
  h.getOne.mockReset();
  h.create.mockReset();
  h.update.mockReset();
});

describe('listChildren', () => {
  it('maps rows to Child DTOs and sorts by name then id server-side', async () => {
    h.getList.mockResolvedValue({ items: [rawChild({ id: 'a', name: 'Ada' }), rawChild({ id: 'b', name: 'Bo' })] });
    const children = await listChildren();
    expect(children).toHaveLength(2);
    expect(children[0]).toEqual({
      id: 'a',
      name: 'Ada',
      birthDate: null,
      archivedAt: null,
      createdAt: '2026-08-29 12:00:00.000Z',
      updatedAt: '2026-08-29 12:00:00.000Z',
    });
    const [, limit, opts] = h.getList.mock.calls[0];
    expect(typeof limit).toBe('number');
    expect(opts.sort).toBe('name,id');
  });

  it('swallows an abort-flagged rejection instead of propagating it', async () => {
    h.getList.mockRejectedValue({ isAbort: true, status: 0, response: {} });
    await expect(listChildren()).resolves.toEqual([]);
  });

  it('rethrows a real failure', async () => {
    h.getList.mockRejectedValue({ status: 500, response: {}, isAbort: false });
    await expect(listChildren()).rejects.toBeTruthy();
  });
});

describe('createChild', () => {
  it('passes a client-generated id and returns the mapped record', async () => {
    h.create.mockResolvedValue(rawChild({ name: 'Mia', birth_date: '2019-04-25 00:00:00.000Z' }));
    const child = await createChild({ name: 'Mia', birthDate: '2019-04-25' });
    expect(h.create).toHaveBeenCalledTimes(1);
    const body = h.create.mock.calls[0][0];
    expect(body.id).toBe(h.fixedId);
    expect(child.birthDate).toBe('2019-04-25');
  });

  it('treats a duplicate-id rejection as already-created: one create, then one read', async () => {
    h.create.mockRejectedValue(duplicateIdError);
    h.getOne.mockResolvedValue(rawChild({ name: 'Mia' }));
    const child = await createChild({ name: 'Mia' });
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.getOne).toHaveBeenCalledTimes(1);
    expect(h.getOne).toHaveBeenCalledWith(h.fixedId);
    expect(child.id).toBe(h.fixedId);
  });

  it('two retried creates with the same id resolve to the same record', async () => {
    h.create.mockRejectedValue(duplicateIdError);
    h.getOne.mockResolvedValue(rawChild({ name: 'Mia' }));
    const a = await createChild({ name: 'Mia' });
    const b = await createChild({ name: 'Mia' });
    expect(a).toEqual(b);
  });

  it('rethrows a non-duplicate create failure', async () => {
    h.create.mockRejectedValue({ status: 500, response: {}, isAbort: false });
    await expect(createChild({ name: 'Mia' })).rejects.toBeTruthy();
  });

  it('rejects an invalid name before calling the SDK', async () => {
    await expect(createChild({ name: '   ' })).rejects.toBeTruthy();
    expect(h.create).not.toHaveBeenCalled();
  });
});

describe('updateChild', () => {
  it('patches the name, trimmed', async () => {
    h.update.mockResolvedValue(rawChild({ name: 'Noah' }));
    await updateChild('id1', { name: '  Noah ' });
    expect(h.update).toHaveBeenCalledWith('id1', { name: 'Noah' });
  });

  it('clears the birthdate when passed null', async () => {
    h.update.mockResolvedValue(rawChild());
    await updateChild('id1', { birthDate: null });
    expect(h.update).toHaveBeenCalledWith('id1', { birth_date: null });
  });

  it('sets a new birthdate', async () => {
    h.update.mockResolvedValue(rawChild({ birth_date: '2020-01-02 00:00:00.000Z' }));
    await updateChild('id1', { birthDate: '2020-01-02' });
    expect(h.update).toHaveBeenCalledWith('id1', { birth_date: '2020-01-02' });
  });
});

describe('archiveChild / restoreChild', () => {
  it("archiveChild writes today's date string", async () => {
    h.update.mockResolvedValue(rawChild({ archived_at: `${todayYmd()} 00:00:00.000Z` }));
    await archiveChild('id1');
    expect(h.update).toHaveBeenCalledWith('id1', { archived_at: todayYmd() });
  });

  it('restoreChild writes null back', async () => {
    h.update.mockResolvedValue(rawChild());
    await restoreChild('id1');
    expect(h.update).toHaveBeenCalledWith('id1', { archived_at: null });
  });
});
