// Create and patch schemas for a child (CHILD-01..03). The name bound matches
// the `children.name` column bound in
// pb_migrations/1756400100_create_children.js exactly, so client and server
// agree (a test in child.test.ts asserts the two numbers are equal). The
// birthdate reuses the shared `ymd` schema from plan 01-01 — same "YYYY-MM-DD"
// format check plus real-calendar-date check, which also rejects a value
// carrying a time component (D-11).
import { z } from 'zod';

import { ymd } from './date';

/** Mirrors `children.name` `max` in the create-children migration. */
export const CHILD_NAME_MAX = 100;

const name = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Enter a name.')
      .max(CHILD_NAME_MAX, `Use at most ${CHILD_NAME_MAX} characters.`),
  );

// An empty string, an omitted value, and an explicit null all mean "no
// birthdate" and normalise to null. Anything else must be a real calendar date
// with no time component.
const birthDateInput = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? null : v),
  ymd.nullable(),
);

// For a patch, an absent birthDate key means "leave it alone" (stays
// undefined); an explicit null means "clear it".
const birthDatePatch = z
  .preprocess((v) => (v === '' ? null : v), ymd.nullable())
  .optional();

export const childInput = z.object({
  name,
  birthDate: birthDateInput,
});

export const childPatch = z.object({
  name: name.optional(),
  birthDate: birthDatePatch,
});

export type ChildInput = z.infer<typeof childInput>;
export type ChildPatch = z.infer<typeof childPatch>;
