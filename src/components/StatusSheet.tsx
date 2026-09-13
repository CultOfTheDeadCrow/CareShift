import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { NoteStatus, SubmissionStatus } from '../hooks/useEntries';
import { useModalA11y } from '../hooks/useModalA11y';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { OFFLINE_GATE_COPY } from '../lib/offlineCopy';
import { Button } from './Button';
import { Close } from './icons';
import { StatusFields } from './StatusFields';
import styles from './StatusSheet.module.css';

// 02-UI-SPEC Copywriting Contract — verbatim.
const SHEET_TITLE = 'Update status';
const CLOSE_LABEL = 'Close';
const DONE_LABEL = 'Done';

export interface StatusSheetProps {
  open: boolean;
  /** The episode's current doctor's-note value — pre-selects that radio. */
  noteStatus: NoteStatus;
  /** The episode's current submission value — pre-selects that radio. */
  submissionStatus: SubmissionStatus;
  onNoteChange: (value: NoteStatus) => void;
  onSubmissionChange: (value: SubmissionStatus) => void;
  /** Inline failure copy rendered near the controls; the sheet stays open. */
  error?: ReactNode;
  onClose: () => void;
}

/**
 * The inline paperwork-status editor (D-20 / DOC-03) — a bottom sheet that reuses
 * every bit of Dialog.tsx's a11y machinery via the shared `useModalA11y` hook
 * (WR-03, 04-REVIEW.md): portal to the document body, a backdrop that closes
 * on a mousedown on itself, an Escape + Tab focus trap, a body-scroll lock,
 * and opener-focus restore on unmount. Only the panel position and its
 * content differ: it is anchored to the bottom edge and its body is the
 * shared `StatusFields` pair, not a re-implementation.
 *
 * Each radio change is applied optimistically by the parent; a failed write
 * reverts the control and renders `error` here with the sheet still open. The
 * sheet closes only on Done, the close glyph, Escape, or a backdrop tap.
 */
export function StatusSheet({
  open,
  noteStatus,
  submissionStatus,
  onNoteChange,
  onSubmissionChange,
  error,
  onClose,
}: StatusSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const titleId = `${id}-title`;

  // The offline mutation gate (PWA-03) — self-contained, like every other
  // gated surface; no prop-drilling from History.tsx.
  const online = useOnlineStatus();

  const { handleKeyDown } = useModalA11y(open, panelRef, onClose);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <span className={styles.grabber} aria-hidden="true" />
        <button
          type="button"
          className={styles.close}
          aria-label={CLOSE_LABEL}
          onClick={onClose}
        >
          <Close />
        </button>

        <h2 id={titleId} className={styles.title}>
          {SHEET_TITLE}
        </h2>

        {!online ? (
          <p className={styles.offlineNotice} role="status">
            {OFFLINE_GATE_COPY}
          </p>
        ) : null}

        <StatusFields
          noteStatus={noteStatus}
          submissionStatus={submissionStatus}
          onNoteChange={onNoteChange}
          onSubmissionChange={onSubmissionChange}
          disabled={!online}
          error={error}
        />

        <Button variant="secondary" fullWidth onClick={onClose}>
          {DONE_LABEL}
        </Button>
      </div>
    </div>,
    document.body,
  );
}
