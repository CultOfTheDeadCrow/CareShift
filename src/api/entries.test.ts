import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stub the SDK seam and the id generator. `newRecordId` is pinned so a
// "retried create" uses the same id the first attempt wrote.
const h = vi.hoisted(() => ({
  getList: vi.fn(),
  getOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  fixedId: 'fixedtestid1234',
}));

vi.mock('./client', () => ({
  pb: {
    collection: () => ({
      getList: h.getList,
      getOne: h.getOne,
      create: h.create,
      update: h.update,
      delete: h.del,
    }),
  },
}));

vi.mock('./ids', () => ({ newRecordId: vi.fn(() => h.fixedId) }));

import { createEntry, deleteEntry, listEntries, updateEntry } from './entries';

const rawEntry = (over: Record<string, unknown> = {}) => ({
  collectionId: 'e',
  collectionName: 'entries',
  id: h.fixedId,
  child: 'child000000001',
  parent: 'parent000000001',
  start_date: '2026-03-04 00:00:00.000Z',
  end_date: '2026-03-06 00:00:00.000Z',
  note_status: 'pending',
  submission_status: 'not_submitted',
  comment: '',
  created: '2026-09-02 12:00:00.000Z',
  updated: '2026-09-02 12:00:00.000Z',
  ...over,
});

const validInput = {
  childId: 'child000000001',
  parentId: 'parent000000001',
  startDate: '2026-03-04',
  endDate: '2026-03-06',
};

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
  h.del.mockReset();
});

describe('listEntries', () => {
  it('maps rows to Entry DTOs and requests the newest-first sort with a page limit', async () => {
    h.getList.mockResolvedValue({ items: [rawEntry(), rawEntry({ id: 'b' })] });
    const entries = await listEntries();
    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual({
      id: h.fixedId,
      childId: 'child000000001',
      parentId: 'parent000000001',
      startDate: '2026-03-04',
      endDate: '2026-03-06',
      noteStatus: 'pending',
      submissionStatus: 'not_submitted',
      comment: null,
      createdAt: '2026-09-02 12:00:00.000Z',
      updatedAt: '2026-09-02 12:00:00.000Z',
    });
    const [, limit, opts] = h.getList.mock.calls[0];
    expect(typeof limit).toBe('number');
    expect(opts.sort).toBe('-start_date,id');
  });

  it('resolves to an empty array on an abort-flagged rejection', async () => {
    h.getList.mockRejectedValue({ isAbort: true, status: 0, response: {} });
    await expect(listEntries()).resolves.toEqual([]);
  });

  it('rethrows a real failure', async () => {
    h.getList.mockRejectedValue({ status: 500, response: {}, isAbort: false });
    await expect(listEntries()).rejects.toBeTruthy();
  });
});

describe('createEntry', () => {
  it('passes the pinned client id and returns the mapped record', async () => {
    h.create.mockResolvedValue(rawEntry());
    const entry = await createEntry(validInput);
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.create.mock.calls[0][0].id).toBe(h.fixedId);
    expect(entry.id).toBe(h.fixedId);
    expect(entry.startDate).toBe('2026-03-04');
  });

  it('writes the pending / not_submitted defaults when the input omits both statuses', async () => {
    h.create.mockResolvedValue(rawEntry());
    await createEntry(validInput);
    const body = h.create.mock.calls[0][0];
    expect(body.note_status).toBe('pending');
    expect(body.submission_status).toBe('not_submitted');
  });

  it('keeps an explicit status when the input supplies it', async () => {
    h.create.mockResolvedValue(rawEntry({ note_status: 'not_needed' }));
    await createEntry({ ...validInput, noteStatus: 'not_needed' });
    expect(h.create.mock.calls[0][0].note_status).toBe('not_needed');
  });

  it('mirrors the start date into end_date when the input has no end date', async () => {
    h.create.mockResolvedValue(rawEntry({ end_date: '2026-03-04 00:00:00.000Z' }));
    await createEntry({ childId: 'c1', parentId: 'p1', startDate: '2026-03-04' });
    expect(h.create.mock.calls[0][0].end_date).toBe('2026-03-04');
  });

  it('recovers a duplicate-id rejection by reading the id back instead of throwing', async () => {
    h.create.mockRejectedValue(duplicateIdError);
    h.getOne.mockResolvedValue(rawEntry());
    const entry = await createEntry(validInput);
    expect(h.create).toHaveBeenCalledTimes(1);
    expect(h.getOne).toHaveBeenCalledTimes(1);
    expect(h.getOne).toHaveBeenCalledWith(h.fixedId);
    expect(entry.id).toBe(h.fixedId);
  });

  it('rethrows a non-duplicate create failure', async () => {
    h.create.mockRejectedValue({ status: 500, response: {}, isAbort: false });
    await expect(createEntry(validInput)).rejects.toBeTruthy();
  });

  it('rejects an out-of-enum status before calling the SDK', async () => {
    await expect(
      createEntry({ ...validInput, noteStatus: 'whenever' }),
    ).rejects.toBeTruthy();
    expect(h.create).not.toHaveBeenCalled();
  });
});

describe('updateEntry', () => {
  it('copies only the supplied keys into a snake_case body', async () => {
    h.update.mockResolvedValue(rawEntry({ note_status: 'received' }));
    await updateEntry('id1', { noteStatus: 'received' });
    expect(h.update).toHaveBeenCalledWith('id1', { note_status: 'received' });
  });

  it('maps a moved date range without touching the other columns', async () => {
    h.update.mockResolvedValue(rawEntry());
    await updateEntry('id1', { startDate: '2026-04-01', endDate: '2026-04-03' });
    expect(h.update).toHaveBeenCalledWith('id1', {
      start_date: '2026-04-01',
      end_date: '2026-04-03',
    });
  });

  it('sends an empty patch body when the patch is empty', async () => {
    h.update.mockResolvedValue(rawEntry());
    await updateEntry('id1', {});
    expect(h.update).toHaveBeenCalledWith('id1', {});
  });
});

describe('deleteEntry', () => {
  it('calls delete on the entries collection with the given id', async () => {
    h.del.mockResolvedValue(true);
    await deleteEntry('id1');
    expect(h.del).toHaveBeenCalledWith('id1');
  });
});
