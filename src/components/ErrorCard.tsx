import type { ReactNode } from 'react';

import { Button } from './Button';
import styles from './ErrorCard.module.css';

export interface ErrorCardProps {
  children: ReactNode;
  /** When set, renders a retry action beneath the message. */
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * A message with the destructive left border, inside a polite live region so
 * assistive tech announces it when it appears without stealing focus.
 */
export function ErrorCard({ children, onRetry, retryLabel = 'Retry' }: ErrorCardProps) {
  return (
    <div className={styles.card} role="status" aria-live="polite">
      <p className={styles.message}>{children}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
