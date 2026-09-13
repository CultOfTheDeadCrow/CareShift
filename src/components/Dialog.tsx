import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useModalA11y } from '../hooks/useModalA11y';
import { Button } from './Button';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Whether the confirm button is `primary` (default) or `destructive`. */
  confirmVariant?: 'primary' | 'destructive';
  confirmInFlight?: boolean;
  /** Disables the confirm button without changing its label — distinct from
   *  `confirmInFlight`, which shows an in-flight state. Used by the offline
   *  mutation gate (PWA-03) to block a mutation-firing confirm action (e.g.
   *  the /children archive dialog) while offline; Cancel is never affected,
   *  and every other Dialog usage is unaffected by default (`false`). */
  confirmDisabled?: boolean;
}

export function Dialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  confirmVariant = 'primary',
  confirmInFlight = false,
  confirmDisabled = false,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const bodyId = `${id}-body`;

  const { handleKeyDown } = useModalA11y(open, panelRef, onCancel);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div id={bodyId} className={styles.body}>
          {children}
        </div>
        <div className={styles.actions}>
          <Button variant="secondary" fullWidth onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            fullWidth
            onClick={onConfirm}
            disabled={confirmDisabled}
            inFlight={confirmInFlight}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
