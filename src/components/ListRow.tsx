import type { ReactNode } from 'react';

import styles from './ListRow.module.css';

export interface ListRowProps {
  /** Line 1 — primary text. */
  primary: ReactNode;
  /** Line 2 — optional secondary / meta text. */
  secondary?: ReactNode;
  /** Trailing slot for actions (links, icon buttons). */
  trailing?: ReactNode;
  /** Dim the row to secondary text (e.g. an archived child). */
  muted?: boolean;
}

export function ListRow({ primary, secondary, trailing, muted }: ListRowProps) {
  return (
    <div className={[styles.row, muted ? styles.muted : ''].filter(Boolean).join(' ')}>
      <div className={styles.text}>
        <span className={styles.primary}>{primary}</span>
        {secondary != null && secondary !== '' ? (
          <span className={styles.secondary}>{secondary}</span>
        ) : null}
      </div>
      {trailing ? <div className={styles.trailing}>{trailing}</div> : null}
    </div>
  );
}
