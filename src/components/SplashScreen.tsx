import { useEffect, useState } from 'react';

import styles from './SplashScreen.module.css';

/**
 * The auth-gate splash: the wordmark at display size with a quiet
 * indeterminate spinner beneath it. Held back by a short entrance delay so it
 * never flashes on a fast session probe (UI-SPEC auth-gate splash).
 */
export function SplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.screen}>
      <span className={styles.wordmark}>CareShift</span>
      <span className={styles.spinner} aria-hidden="true" />
    </div>
  );
}
