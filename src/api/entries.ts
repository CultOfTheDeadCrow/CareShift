// The entries CRUD surface (LOG-01..08, DOC-01..03). Every screen and hook goes
// through this layer; it is the only place the PocketBase SDK is touched for
// entries (D-04). Structurally a copy of src/api/children.ts: idempotent create
// with duplicate-id recovery, an explicit page limit, a deterministic sort, and
// an abort-swallowing list. Unlike children.ts it DOES expose a delete —
// episodes are hard-deleted (LOG-07 / D-22); src/guards/entriesApiSurface.test.ts
// asserts that delete is scoped to the entries collection and nowhere else.
import { entryInput, entryPatch } from '../schemas/entry';
import { pb } from './client';
import { isAborted, isDuplicateId } from './errors';
import { newRecordId } from './ids';
import { mapEntryRecord } from './map';
import type { Entry } from './types';

const COLLECTION = 'entries';

// Newest episode first, record id as the deterministic tiebreaker — two devices
// render History in the same order and a refetch never reshuffles equal start
// dates (LOG-08 / D-17).
const LIST_SORT = '-start_date,id';

// An explicit upper bound rather than relying on the SDK's default page size
// (T-01-16). History loads the whole collection and filters client-side
// (D-18 / D-25); a two-person household stays far under this for its lifetime.
const PAGE_LIMIT = 500;

/** The status a new episode gets when the create form omits it (D-11). */
const DEFAULT_NOTE_STATUS = 'pending';
const DEFAULT_SUBMISSION_STATUS = 'not_submitted';

/**
 * Every episode, sorted server-side. An abort-flagged rejection (the SDK
 * auto-cancelling a duplicate in-flight GET, Pitfall A) resolves to [] — it is
 * not a real failure and must not surface to the user.
 */
export async function listEntries(): Promise<Entry[]> {
  try {
    const page = await pb
      .collection(COLLECTION)
      .getList(1, PAGE_LIMIT, { sort: LIST_SORT });
    return page.items.map(mapEntryRecord);
  } catch (err) {
    if (isAborted(err)) return [];
    throw err;
  }
}

/**
 * Create an episode. The record id is generated before the call and passed
 * explicitly, so a retried create is a no-op: on the duplicate-id rejection the
 * first attempt already wrote the row, so we read and return that instead of
 * erroring (D-05, Pitfall 11). The two status defaults are applied HERE, never
 * accepted from the caller (D-06 "never trusted from the client"); an empty end
 * date mirrors the start (D-09).
 */
export async function createEntry(input: unknown): Promise<Entry> {
  const dto = entryInput.parse(input);
  const id = newRecordId();
  const body = {
    id,
    child: dto.childId,
    parent: dto.parentId,
    start_date: dto.startDate,
    end_date: dto.endDate ?? dto.startDate,
    note_status: dto.noteStatus ?? DEFAULT_NOTE_STATUS,
    submission_status: dto.submissionStatus ?? DEFAULT_SUBMISSION_STATUS,
    comment: dto.comment ?? '',
  };

  try {
    const record = await pb.collection(COLLECTION).create(body);
    return mapEntryRecord(record);
  } catch (err) {
    if (isDuplicateId(err)) {
      const existing = await pb.collection(COLLECTION).getOne(id);
      return mapEntryRecord(existing);
    }
    throw err;
  }
}

/**
 * Patch an episode. Only the keys present in `patch` are written; an omitted
 * key leaves that column untouched (LOG-06). Relations are set by id string.
 */
export async function updateEntry(id: string, patch: unknown): Promise<Entry> {
  const dto = entryPatch.parse(patch);
  const body: Record<string, unknown> = {};
  if (dto.childId !== undefined) body.child = dto.childId;
  if (dto.parentId !== undefined) body.parent = dto.parentId;
  if (dto.startDate !== undefined) body.start_date = dto.startDate;
  if (dto.endDate !== undefined) body.end_date = dto.endDate;
  if (dto.noteStatus !== undefined) body.note_status = dto.noteStatus;
  if (dto.submissionStatus !== undefined) body.submission_status = dto.submissionStatus;
  if (dto.comment !== undefined) body.comment = dto.comment ?? '';
  const record = await pb.collection(COLLECTION).update(id, body);
  return mapEntryRecord(record);
}

/**
 * Hard-delete an episode (LOG-07 / D-22). This is the one place in the api
 * layer where `.delete(` is legitimate — the entries collection grants
 * deleteRule to the authenticated household, and the confirm dialog is the
 * safety net (v1 is online-only, no tombstones).
 */
export async function deleteEntry(id: string): Promise<void> {
  await pb.collection(COLLECTION).delete(id);
}
