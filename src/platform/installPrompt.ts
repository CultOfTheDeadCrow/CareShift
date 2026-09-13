// beforeinstallprompt capture (D-06, PWA-01). A module-level singleton,
// registered at import time — not inside a component effect that could mount
// after the event already fired. The event fires once, early; a component
// effect registered later would silently miss it, leaving an install button
// that does nothing (RESEARCH Pitfall 2). Must be imported once, early, from
// src/main.tsx (a side-effect import) so this listener is registered before
// any component mounts.

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    for (const listener of listeners) listener();
  });
}

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

/** True once a `beforeinstallprompt` event has been captured and not yet
 *  consumed. */
export function canInstall(): boolean {
  return deferredPrompt !== null;
}

/** Subscribe to install-availability changes. Returns an unsubscribe
 *  function. */
export function subscribeInstallAvailability(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows the native install dialog for the captured event. Resolves to
 *  `'unavailable'` (never throws) when nothing has been captured yet. The
 *  deferred event is single-use: after this resolves, `canInstall()` is
 *  false again regardless of the outcome — an accepted install and a
 *  declined native dialog are both normal, non-error outcomes (RESEARCH
 *  Pitfall 2). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  await deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  notifyListeners();
  return outcome;
}
