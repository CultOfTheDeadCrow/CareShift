import styles from './SkeletonRow.module.css';

/** One neutral placeholder block sized like a ListRow. */
export function SkeletonRow() {
  return <div className={styles.row} aria-hidden="true" />;
}
