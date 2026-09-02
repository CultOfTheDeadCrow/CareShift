// Create and patch schemas for a sick-day episode (LOG-01, LOG-02, LOG-06,
// DOC-01, DOC-02). Mirrors src/schemas/child.ts: the two dates reuse the shared
// `ymd` schema (format + real-calendar-date check, which also rejects a value
// carrying a time component), and the comment bound matches the `comment`
// column `max` in pb_migrations/1756400900_create_entries.js exactly — a test
// in entry.test.ts asserts the two numbers are equal so client and server
// cannot drift.
//
// NOT enforced here: the cross-year and end-before-start rules (they need
// UI-SPEC copy and a shared error slot — they land in plan 02-02), and the
// current-year bound (a form-level concern). The status enums live here and
// ONLY here — the migration stores them as plain text (D-03).
import { z } from 'zod';

import { ymd } from './date';

/** Mirrors `comment` `max` in the create-entries migration. */
export const ENTRY_COMMENT_MAX = 2000;

export const NOTE_STATUS_VALUES = ['not_needed', 'pending', 'received'] as const;
export const SUBMISSION_STATUS_VALUES = [
  'not_submitted',
  'submitted',
  'reimbursed',
] as const;

const relationId = z.string().min(1);

// An empty string or null end date means "single day — mirror the start on
// save" (D-09). The mirroring happens in createEntry, not here, so the parsed
// value is simply `undefined`.
const endDateInput = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  ymd.optional(),
);

const comment = z
  .string()
  .trim()
  .max(ENTRY_COMMENT_MAX, `Use at most ${ENTRY_COMMENT_MAX} characters.`)
  .optional();

export const entryInput = z.object({
  childId: relationId,
  parentId: relationId,
  startDate: ymd,
  endDate: endDateInput,
  noteStatus: z.enum(NOTE_STATUS_VALUES).optional(),
  submissionStatus: z.enum(SUBMISSION_STATUS_VALUES).optional(),
  comment,
});

// For a patch, an absent key means "leave it alone". `endDate` is a plain
// optional ymd (an edit always supplies a concrete last day); `comment` is
// nullable so it can be cleared.
export const entryPatch = z.object({
  childId: relationId.optional(),
  parentId: relationId.optional(),
  startDate: ymd.optional(),
  endDate: ymd.optional(),
  noteStatus: z.enum(NOTE_STATUS_VALUES).optional(),
  submissionStatus: z.enum(SUBMISSION_STATUS_VALUES).optional(),
  comment: z.preprocess(
    (v) => (v === '' ? null : v),
    z.string().trim().max(ENTRY_COMMENT_MAX).nullable(),
  ).optional(),
});

export type EntryInput = z.infer<typeof entryInput>;
export type EntryPatch = z.infer<typeof entryPatch>;
