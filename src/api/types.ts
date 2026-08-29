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

export interface YearConfig {
  id: string;
  year: number;
  perChildLimit: number;
  perParentCap: number;
}
