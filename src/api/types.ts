// App-owned DTOs (D-04). These are the application's types — never the raw
// PocketBase record shapes. No `collectionId` / `collectionName` field ever
// crosses this boundary; src/api/map.ts is the single translation point.

export interface Child {
  id: string;
  name: string;
  /** "YYYY-MM-DD" or null — never "" and never today's date (D-11, D-18). */
  birthDate: string | null;
  /** "YYYY-MM-DD" while archived, null while active (D-16). */
  archivedAt: string | null;
  /** Server-maintained (D-13). Surfaced for a later cheap stale-edit guard. */
  createdAt: string;
  updatedAt: string;
}

export interface Parent {
  id: string;
  displayName: string;
}

/** Doctor's-note status for an episode (DOC-01). Stored as text; the enum is
 * enforced only in src/schemas/entry.ts so a 4th state is a schema edit, not a
 * migration (D-03). */
export type NoteStatus = 'not_needed' | 'pending' | 'received';

/** Insurance/employer submission status for an episode (DOC-02). Same storage
 * and enforcement rule as NoteStatus. */
export type SubmissionStatus = 'not_submitted' | 'submitted' | 'reimbursed';

/**
 * One sick-day episode (LOG-01). `childId` / `parentId` are plain relation id
 * strings — the relations are never `expand`-ed, so no SDK collection metadata
 * crosses this boundary (D-04). Both dates are "YYYY-MM-DD" and never "" (the
 * columns are required; createEntry mirrors an empty end onto the start).
 */
export interface Entry {
  id: string;
  childId: string;
  parentId: string;
  startDate: string;
  endDate: string;
  noteStatus: NoteStatus;
  submissionStatus: SubmissionStatus;
  /** The optional note ("" -> null, per the map.ts convention). */
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface YearConfig {
  id: string;
  year: number;
  perChildLimit: number;
  perParentCap: number;
}
