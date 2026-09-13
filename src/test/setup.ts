// Component-test harness setup (Phase 2 Nyquist validation — reverses the
// standing "no React component-test harness" decision for the 7 rendered-UI
// flows in WINDOWS.md #5–#11). Wires jest-dom matchers into vitest's expect and
// unmounts every rendered tree after each test so portals (Dialog / StatusSheet)
// never leak between cases.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom does not implement matchMedia; src/platform/ios.ts's isStandalone()
// (and every component that reaches it, e.g. InstallPrompt) would throw in
// every test otherwise. The standard jsdom shim shape — individual tests
// override `matches` where they need standalone mode.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
});

afterEach(() => {
  cleanup();
});
