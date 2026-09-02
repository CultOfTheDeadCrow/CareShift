import { statusTone } from '../lib/entryStatus';
import type { NoteStatus, SubmissionStatus } from '../hooks/useEntries';
import styles from './StatusBadge.module.css';

export interface StatusBadgeProps {
  /** The stored status value; its tone drives the colour treatment. */
  value: NoteStatus | SubmissionStatus;
  /** The badge label from NOTE_OPTIONS / SUBMISSION_OPTIONS. */
  label: string;
}

/**
 * A read-only status indicator — an 8px round dot plus a label (D-16). No
 * background fill, no border, not focusable. The dot is decorative and hidden
 * from assistive technology; the label text is the accessible content.
 */
export function StatusBadge({ value, label }: StatusBadgeProps) {
  const tone = statusTone(value);
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
