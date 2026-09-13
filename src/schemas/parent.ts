// zod validation for a parent's display name (D-17). Copies
// src/schemas/child.ts's `trim -> min(1) -> max(CONST)` idiom exactly. The
// bound mirrors `parents.display_name`'s declared `max` in
// pb_migrations/1756400200_create_parents.js — a test in parent.test.ts
// asserts the two numbers agree, so client and server cannot drift (T-03-15).
import { z } from 'zod';

/** Mirrors `parents.display_name` `max` in the create-parents migration. */
export const PARENT_NAME_MAX = 100;

export const parentNameInput = z
  .string()
  .transform((s) => s.trim())
  .pipe(
    z
      .string()
      .min(1, 'Enter a name.')
      .max(PARENT_NAME_MAX, `Use at most ${PARENT_NAME_MAX} characters.`),
  );

export type ParentNameInput = z.infer<typeof parentNameInput>;
