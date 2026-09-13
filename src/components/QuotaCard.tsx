import { QuotaStateMarker } from './QuotaStateMarker';
import styles from './QuotaCard.module.css';
import type { QuotaState } from '../lib/quota/state';

export interface QuotaCardRow {
  id: string;
  label: string;
  used: number;
  limit: number;
  /** The near/at-limit/over state, computed upstream by src/lib/quota/
   *  (D-03) — QuotaCard renders the marker from this, never recomputes it. */
  state: QuotaState;
  /** Days over the limit; only read when state === 'over'. */
  over: number;
}

export interface QuotaCardProps {
  /** The child's display name, or the fixed "Overall cap" title. */
  title: string;
  /** Archived-child de-emphasis (D-06) — Body/400, secondary text colour,
   *  plus a literal " (archived)" suffix appended to the title here. */
  muted?: boolean;
  rows: QuotaCardRow[];
}

/**
 * One presentational card — a child's quota row-set, or the overall-cap card
 * (D-06/D-07). Pure presentation: zero data fetching, zero arithmetic. Every
 * `used`/`limit`/`state`/`over` figure is computed upstream by
 * `src/lib/quota/` and only rendered here (03-UI-SPEC Component Contracts).
 * Rows are read-only, so the 44px tap floor deliberately does not apply.
 */
export function QuotaCard({ title, muted, rows }: QuotaCardProps) {
  const displayTitle = muted ? `${title} (archived)` : title;
  return (
    <div className={styles.card}>
      <p className={[styles.title, muted ? styles.muted : ''].filter(Boolean).join(' ')}>
        {displayTitle}
      </p>
      {rows.map((row) => (
        <div key={row.id} className={styles.row}>
          <span className={styles.label}>{row.label}</span>
          <span className={styles.figureGroup}>
            <span className={styles.figure}>
              {row.used} / {row.limit}
            </span>
            {row.state !== 'ok' && (
              <QuotaStateMarker
                state={row.state}
                overAmount={row.state === 'over' ? row.over : undefined}
              />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
