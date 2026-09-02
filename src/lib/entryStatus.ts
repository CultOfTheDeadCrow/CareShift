// The single source of render order, labels and colour treatment for the two
// episode paperwork statuses (DOC-01, DOC-02). Nothing else in the app re-lists
// the status values — StatusFields and StatusBadge both map over these arrays.
//
// The option arrays are typed against the NoteStatus / SubmissionStatus unions
// from src/api/types.ts, so a mistyped value is a compile error. Order is fixed
// by the 02-UI-SPEC.md field-label and badge-label tables.
import type { NoteStatus, SubmissionStatus } from '../api/types';

export type StatusTone = 'attention' | 'done' | 'muted';

export interface StatusOption<T extends string> {
  value: T;
  /** Radio-row label on the edit form / status sheet. */
  label: string;
  /** Compact label on a read-only StatusBadge. */
  badgeLabel: string;
}

export const NOTE_OPTIONS: readonly StatusOption<NoteStatus>[] = [
  { value: 'not_needed', label: 'Not needed', badgeLabel: 'No note needed' },
  { value: 'pending', label: 'Pending', badgeLabel: 'Note pending' },
  { value: 'received', label: 'Received', badgeLabel: 'Note received' },
];

export const SUBMISSION_OPTIONS: readonly StatusOption<SubmissionStatus>[] = [
  { value: 'not_submitted', label: 'Not submitted', badgeLabel: 'Not submitted' },
  { value: 'submitted', label: 'Submitted', badgeLabel: 'Submitted' },
  { value: 'reimbursed', label: 'Reimbursed', badgeLabel: 'Reimbursed' },
];

// "You owe an action" — the pending note and the not-yet-submitted claim.
const ATTENTION: ReadonlySet<string> = new Set<string>(['pending', 'not_submitted']);
// Done — the note is in hand and the claim is reimbursed.
const DONE: ReadonlySet<string> = new Set<string>(['received', 'reimbursed']);

/**
 * The colour treatment for a status value: `attention` for a pending note or an
 * un-submitted claim, `done` for a received note or a reimbursed claim, and
 * `muted` for the two neutral states (note not needed, claim submitted).
 */
export function statusTone(value: NoteStatus | SubmissionStatus): StatusTone {
  if (ATTENTION.has(value)) return 'attention';
  if (DONE.has(value)) return 'done';
  return 'muted';
}
