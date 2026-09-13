// Generic auto-dismissing confirmation toast (04-UI-SPEC). Visual shape
// copies ErrorCard exactly, recoloured to --color-success-text. Mounted
// conditionally by whatever triggers it — not a global provider/queue, since
// at most one is ever shown at a time this phase.
import { useEffect, useRef } from 'react';
import type { ComponentType, SVGProps } from 'react';

import { Check } from './icons';
import styles from './Toast.module.css';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export interface ToastProps {
  message: string;
  icon?: IconComponent;
  duration?: number;
  onDismiss: () => void;
}

export function Toast({ message, icon: IconComponent = Check, duration = 4000, onDismiss }: ToastProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timerRef.current = setTimeout(onDismiss, duration);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arming on every onDismiss identity change would restart the timer unexpectedly; duration/onDismiss are effectively fixed for a mounted toast's lifetime.
  }, [duration]);

  function handleClick() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onDismiss();
  }

  return (
    <div className={styles.toast} role="status" aria-live="polite" onClick={handleClick}>
      <IconComponent width={16} height={16} aria-hidden />
      <p className={styles.message}>{message}</p>
    </div>
  );
}
