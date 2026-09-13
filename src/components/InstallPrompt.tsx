// The Android/desktop and iOS first-visit install banners (D-06/D-07). No
// props — it branches internally on the platform seam, matching
// OfflineBanner's self-contained contract. Renders null when the app is
// already standalone, when the relevant variant was dismissed, or when
// neither platform branch is eligible.
//
// The `data-role="app-banner"` attribute is a print-only hook (see
// OfflineBanner.tsx's matching comment) — 04-04's Year Summary print
// stylesheet hides every element carrying it.
import { useState, useSyncExternalStore } from 'react';

import {
  canInstall,
  promptInstall,
  subscribeInstallAvailability,
} from '../platform/installPrompt';
import { isIosSafari, isStandalone } from '../platform/ios';
import { Button } from './Button';
import { Close, Share } from './icons';
import styles from './InstallPrompt.module.css';

const ANDROID_DISMISSED_KEY = 'careshift.install.dismissed.android';
const IOS_DISMISSED_KEY = 'careshift.install.dismissed.ios';

const ANDROID_TEXT = 'Install CareShift on your home screen for quick access.';
const IOS_TEXT = 'Install CareShift: tap Share, then "Add to Home Screen."';

/** Mirrors src/platform/prefs.ts's silent-degrade contract: a storage
 *  failure (Safari private mode) degrades to "not dismissed" / a no-op
 *  write, never throws. */
function readDismissed(key: string): boolean {
  try {
    return globalThis.localStorage?.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(key: string): void {
  try {
    globalThis.localStorage?.setItem(key, '1');
  } catch {
    // ignore — a persistence failure just means the banner may reappear
  }
}

export function InstallPrompt() {
  const installAvailable = useSyncExternalStore(
    subscribeInstallAvailability,
    canInstall,
    () => false,
  );
  const ios = isIosSafari();
  const standalone = isStandalone();
  const [androidDismissed, setAndroidDismissed] = useState(() =>
    readDismissed(ANDROID_DISMISSED_KEY),
  );
  const [iosDismissed, setIosDismissed] = useState(() => readDismissed(IOS_DISMISSED_KEY));

  if (standalone) return null;

  const showAndroid = installAvailable && !ios && !androidDismissed;
  const showIos = ios && !standalone && !iosDismissed;

  if (showAndroid) {
    async function handleInstall() {
      // Both an accepted install and a declined native dialog are normal,
      // non-error outcomes (RESEARCH Pitfall 2) — the banner closes either way.
      await promptInstall();
      writeDismissed(ANDROID_DISMISSED_KEY);
      setAndroidDismissed(true);
    }

    function handleDismiss() {
      writeDismissed(ANDROID_DISMISSED_KEY);
      setAndroidDismissed(true);
    }

    return (
      <div className={styles.banner} data-role="app-banner" role="status" aria-live="polite">
        <p className={styles.text}>{ANDROID_TEXT}</p>
        <Button variant="primary" onClick={handleInstall}>
          Install app
        </Button>
        <button
          type="button"
          className={styles.dismiss}
          aria-label="Dismiss"
          onClick={handleDismiss}
        >
          <Close />
        </button>
      </div>
    );
  }

  if (showIos) {
    function handleDismiss() {
      writeDismissed(IOS_DISMISSED_KEY);
      setIosDismissed(true);
    }

    return (
      <div className={styles.banner} data-role="app-banner" role="status" aria-live="polite">
        <Share width={20} height={20} aria-hidden />
        <p className={styles.text}>{IOS_TEXT}</p>
        <button
          type="button"
          className={styles.dismiss}
          aria-label="Dismiss"
          onClick={handleDismiss}
        >
          <Close />
        </button>
      </div>
    );
  }

  return null;
}
