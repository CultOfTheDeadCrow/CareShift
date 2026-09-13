// Service-worker registration ownership (D-04/D-05, PWA-04). This is the
// only module in the app that imports a Vite virtual module. It owns
// service-worker registration outright — `injectRegister: null` in
// vite.config.ts means the plugin does not register a second worker. No
// update-available prompt, modal or banner exists anywhere in this app
// (D-04): registerType: 'autoUpdate' swaps in a new build silently, and the
// only user-facing signal this phase adds is the one-time "works offline
// now" toast (D-05) driven by useOfflineReady below.
import { useRegisterSW } from 'virtual:pwa-register/react';

export interface OfflineReadyState {
  offlineReady: boolean;
  dismiss: () => void;
}

/** Registers the service worker and exposes the one-time offline-ready
 *  signal (D-05). Deliberately ignores `needRefresh` entirely — consuming it
 *  would be the first step toward the update prompt D-04 forbids. */
export function useOfflineReady(): OfflineReadyState {
  const { offlineReady: [offlineReady, setOfflineReady] } = useRegisterSW();

  return {
    offlineReady,
    dismiss: () => setOfflineReady(false),
  };
}
