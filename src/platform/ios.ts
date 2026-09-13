// iOS Safari and standalone-display detection (D-07, PWA-01). This is the
// only place in the app allowed to read `navigator.userAgent` or the
// standalone display signal — every component/hook reaches this seam
// instead, matching CLAUDE.md's "isolate browser-only APIs behind a
// `platform/` module" constraint.
//
// Neither function ever throws: detection failures silently degrade to
// `false` (no banner shown), mirroring src/platform/prefs.ts's silent-degrade
// contract, rather than crashing the app over a UA-parsing edge case.

/** True only for actual iOS Safari — excludes Chrome/Firefox/Edge on iOS,
 *  which all report a Safari-like UA but carry their own browser tokens. */
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    const ua = navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    return isIos && isSafari;
  } catch {
    return false;
  }
}

/** True when the app is running installed/standalone, on either platform.
 *  Combines iOS Safari's own non-standard `navigator.standalone` flag with
 *  the standards-track `display-mode: standalone` media query — neither
 *  alone covers both platforms (RESEARCH Pitfall 3). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return true;
    return window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}
