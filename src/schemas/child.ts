// STUB (RED) — see src/schemas/child.test.ts
import { z } from 'zod';

export const CHILD_NAME_MAX = 100;

export const childInput = z.object({ name: z.string(), birthDate: z.null() });
export const childPatch = z.object({});
