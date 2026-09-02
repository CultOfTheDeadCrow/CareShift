import { Link, useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import styles from './Placeholder.module.css';

/**
 * Phase 1 placeholder plus the quick-log primary action (LOG-10 / D-13). The
 * days-used overview this screen describes is Phase 3's deliverable — the
 * placeholder copy stays as-is; only the "Log sick day" button is new.
 */
export function Overview() {
  const navigate = useNavigate();

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Overview</h1>
      <Button
        className={styles.cta}
        variant="primary"
        fullWidth
        onClick={() => navigate('/log')}
      >
        Log sick day
      </Button>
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
