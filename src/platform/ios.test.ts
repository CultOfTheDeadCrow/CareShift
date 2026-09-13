import { afterEach, describe, expect, it, vi } from 'vitest';

import { isIosSafari, isStandalone } from './ios';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IOS_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1';
const IOS_FIREFOX_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/126.0 Mobile/15E148 Safari/605.1.15';
const IOS_EDGE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/125.0.2535.85 Mobile/15E148 Safari/605.1.15';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

function stubUserAgent(ua: string) {
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    get: () => ua,
  });
}

function stubStandalone(value: boolean | undefined) {
  Object.defineProperty(navigator, 'standalone', {
    configurable: true,
    get: () => value,
  });
}

function stubMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  // Restore the jsdom-shimmed matchMedia from src/test/setup.ts for other files.
  stubMatchMedia(false);
  stubStandalone(undefined);
});

describe('isIosSafari', () => {
  it('is true for a stock iPhone Safari user-agent string', () => {
    stubUserAgent(IOS_SAFARI_UA);
    expect(isIosSafari()).toBe(true);
  });

  it('is false for Chrome on iOS (CriOS)', () => {
    stubUserAgent(IOS_CHROME_UA);
    expect(isIosSafari()).toBe(false);
  });

  it('is false for Firefox on iOS (FxiOS)', () => {
    stubUserAgent(IOS_FIREFOX_UA);
    expect(isIosSafari()).toBe(false);
  });

  it('is false for Edge on iOS (EdgiOS)', () => {
    stubUserAgent(IOS_EDGE_UA);
    expect(isIosSafari()).toBe(false);
  });

  it('is false for an Android Chrome user-agent', () => {
    stubUserAgent(ANDROID_CHROME_UA);
    expect(isIosSafari()).toBe(false);
  });

  it('is false for a desktop Chrome user-agent', () => {
    stubUserAgent(DESKTOP_CHROME_UA);
    expect(isIosSafari()).toBe(false);
  });
});

describe('isStandalone', () => {
  it('is true when navigator.standalone is true even though matchMedia reports no standalone mode', () => {
    stubStandalone(true);
    stubMatchMedia(false);
    expect(isStandalone()).toBe(true);
  });

  it('is true when matchMedia display-mode standalone matches even though navigator.standalone is undefined', () => {
    stubStandalone(undefined);
    stubMatchMedia(true);
    expect(isStandalone()).toBe(true);
  });

  it('is false when both signals are absent', () => {
    stubStandalone(undefined);
    stubMatchMedia(false);
    expect(isStandalone()).toBe(false);
  });

  it('does not throw when matchMedia is missing entirely', () => {
    stubStandalone(undefined);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });
    expect(() => isStandalone()).not.toThrow();
  });
});
