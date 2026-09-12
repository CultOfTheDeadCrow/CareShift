import type { ReactNode } from 'react';

import styles from './QuotaCard.module.css';

export interface QuotaCardRow {
  id: string;
  label: string;
  used: number;
  limit: number;
  /** The near/at-limit/over treatment (03-UI-SPEC QuotaStateMarker). Unused
   *  by this plan — 03-02 wires a real marker in. */
  marker?: ReactNode;
}

export interface QuotaCardProps {
  /** The child's display name, or the fixed "Overall cap" title. */
  title: string;
  /** Archived-child de-emphasis (D-06) — Body/400, secondary text colour. */
  muted?: boolean;
  rows: QuotaCardRow[];
}

/**
 * One presentational card — a child's quota row-set, or the overall-cap card
 * (D-06/D-07). Pure presentation: zero data fetching, zero arithmetic. Every
 * `used`/`limit` figure and `marker` is computed upstream by
 * `src/lib/quota/` and only rendered here (03-UI-SPEC Component Contracts).
 * Rows are read-only, so the 44px tap floor deliberately does not apply.
 */
export function QuotaCard({ title, muted, rows }: QuotaCardProps) {
  return (
    <div className={styles.card}>
      <p className={[styles.title, muted ? styles.muted : ''].filter(Boolean).join(' ')}>
        {title}
      </p>
      {rows.map((row) => (
        <div key={row.id} className={styles.row}>
          <span className={styles.label}>{row.label}</span>
          <span className={styles.figureGroup}>
            <span className={styles.figure}>
              {row.used} / {row.limit}
            </span>
            {row.marker}
          </span>
        </div>
      ))}
    </div>
  );
}
