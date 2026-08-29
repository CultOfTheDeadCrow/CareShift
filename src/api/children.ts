// The children CRUD surface (CHILD-01..05). Every later phase calls this layer;
// components and hooks never import the SDK. Idempotent create, soft archive,
// and an abort-swallowing list.
import { childInput, childPatch } from '../schemas/child';
import { pb } from './client';
import { todayYmd } from './dates';
import { isAborted, isDuplicateId } from './errors';
import { newRecordId } from './ids';
import { mapChildRecord } from './map';
import type { Child } from './types';

const COLLECTION = 'children';

// Name ascending, id ascending as the deterministic tiebreaker — two devices
// render the same order and a refetch does not reshuffle equal names (CHILD-05).
const LIST_SORT = 'name,id';

// An explicit upper bound rather than relying on the SDK's default page size
// (T-01-16). One household's children never approach this.
const PAGE_LIMIT = 500;

/**
 * Every active and archived child, sorted server-side. An abort-flagged
 * rejection (the SDK auto-cancelling a duplicate in-flight GET, Pitfall A) is
 * swallowed — it is not a real failure and must not surface to the user.
 */
export async function listChildren(): Promise<Child[]> {
  try {
    const page = await pb.collection(COLLECTION).getList(1, PAGE_LIMIT, { sort: LIST_SORT });
    return page.items.map(mapChildRecord);
  } catch (err) {
    if (isAborted(err)) return [];
    throw err;
  }
}

/**
 * Create a child. The record id is generated before the call and passed
 * explicitly, so a retried create is a no-op: on the duplicate-id rejection the
 * first attempt already wrote the row, so we read and return that instead of
 * erroring (D-12, T-01-15).
 */
export async function createChild(input: unknown): Promise<Child> {
  const dto = childInput.parse(input);
  const id = newRecordId();
  const body = {
    id,
    name: dto.name,
    birth_date: dto.birthDate ?? '',
    archived_at: '',
  };

  try {
    const record = await pb.collection(COLLECTION).create(body);
    return mapChildRecord(record);
  } catch (err) {
    if (isDuplicateId(err)) {
      const existing = await pb.collection(COLLECTION).getOne(id);
      return mapChildRecord(existing);
    }
    throw err;
  }
}

/**
 * Patch a child's name and/or birthdate. Passing `birthDate: null` clears it;
 * omitting the key leaves it untouched. Clearing the name is rejected by the
 * schema (D-19 — rename always allowed, but never to nothing).
 */
export async function updateChild(id: string, patch: unknown): Promise<Child> {
  const dto = childPatch.parse(patch);
  const body: Record<string, unknown> = {};
  if (dto.name !== undefined) body.name = dto.name;
  if (dto.birthDate !== undefined) body.birth_date = dto.birthDate; // string or null
  const record = await pb.collection(COLLECTION).update(id, body);
  return mapChildRecord(record);
}

/** Soft archive: writes today's date string. The record is preserved (D-16). */
export async function archiveChild(id: string): Promise<Child> {
  const record = await pb.collection(COLLECTION).update(id, { archived_at: todayYmd() });
  return mapChildRecord(record);
}

/** Restore an archived child: clears the archive date (D-17). */
export async function restoreChild(id: string): Promise<Child> {
  const record = await pb.collection(COLLECTION).update(id, { archived_at: null });
  return mapChildRecord(record);
}
