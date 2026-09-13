import { Link } from 'react-router-dom';

import { ChevronRight } from './icons';
import { ListRow } from './ListRow';
import styles from './NeedsAttentionList.module.css';
import { formatDateRange } from '../lib/entryDisplay';
import type { AttentionRow } from '../lib/quota/overview';

export interface NeedsAttentionListProps {
  /** Already sorted by the caller (oldest startDate first, id tiebreaker) —
   *  this component does no filtering and no sorting of its own. */
  rows: AttentionRow[];
}

const MIDDLE_DOT = '·';
const EMPTY_TEXT = 'Nothing needs attention.';

/**
 * The Overview's "Needs attention" sub-section (ALERT-03/04). Purely derived
 * every render from `model.attention` — no local "seen"/dismissed state.
 * Each row opens `/log?id=…` (D-19); the whole row is the single tap target.
 */
export function NeedsAttentionList({ rows }: NeedsAttentionListProps) {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>Needs attention</h2>
      {rows.length === 0 ? (
        <p className={styles.empty}>{EMPTY_TEXT}</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((row) => (
            <li key={row.entryId} className={styles.item}>
              <Link to={`/log?id=${row.entryId}`} className={styles.rowLink}>
                <ListRow
                  primary={`${row.childName} ${MIDDLE_DOT} ${formatDateRange(row.startDate, row.endDate)}`}
                  secondary={row.reasons.join(` ${MIDDLE_DOT} `)}
                  trailing={
                    <ChevronRight
                      className={styles.chevron}
                      width={20}
                      height={20}
                      aria-hidden="true"
                    />
                  }
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
