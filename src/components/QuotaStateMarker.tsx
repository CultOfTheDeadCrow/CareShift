import { Warning } from './icons';
import styles from './QuotaStateMarker.module.css';

export interface QuotaStateMarkerProps {
  /** The near/at_limit/over treatment. `ok` is never passed — the caller
   *  omits the marker entirely for that state (03-UI-SPEC Component
   *  Contracts). */
  state: 'near' | 'at_limit' | 'over';
  /** Days over the limit — required when `state === 'over'`, taken straight
   *  from the view-model's `over` figure (never recomputed here, D-03). */
  overAmount?: number;
}

/**
 * The three quota-state visual treatments (D-07, ALERT-01/02), deliberately
 * escalating in visual weight so a parent can tell them apart without
 * reading the label: `near` is plain warning text, `at_limit` and `over` are
 * filled pills of increasing severity. Never renders for `state === 'ok'`.
 * The icon is always aria-hidden; the adjacent text is the accessible
 * content (same convention as StatusBadge's dot).
 */
export function QuotaStateMarker({ state, overAmount }: QuotaStateMarkerProps) {
  if (state === 'near') {
    return (
      <span className={styles.near}>
        <Warning width={16} height={16} aria-hidden="true" />
        near
      </span>
    );
  }

  if (state === 'at_limit') {
    return <span className={`${styles.pill} ${styles.atLimit}`}>at limit</span>;
  }

  return <span className={`${styles.pill} ${styles.over}`}>+{overAmount} over</span>;
}
