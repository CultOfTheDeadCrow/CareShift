import { Link } from 'react-router-dom';

import styles from './Placeholder.module.css';

/**
 * Phase 1 placeholder. The days-used overview this screen describes is
 * Phase 3's deliverable (D-14) — this is complete as specified, not a stub.
 */
export function Overview() {
  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Overview</h1>
      <p className={styles.body}>
        Your days-used overview appears here once sick-day logging is added. For
        now, set up the children you want to track.
      </p>
      <Link className={styles.link} to="/children">
        Go to Children
      </Link>
    </main>
  );
}
