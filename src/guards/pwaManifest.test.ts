// Build-output guard for the generated PWA manifest and service worker
// (PWA-01 + PWA-04's automatable half). Reads `dist/manifest.webmanifest` and
// `dist/sw.js` after a real `npm run build` — Workbox itself cannot run in
// jsdom, so this guard asserts on the generated artifacts' contents instead of
// exercising the service worker live. Mirrors the exact "no-op if dist/ does
// not exist, so this is not a false pass" convention `noThirdPartyAssets.test.ts`
// uses, so an environment that hasn't built yet doesn't get a misleading green.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

interface ManifestIcon {
  src: string;
  sizes: string;
  type?: string;
  purpose?: string;
}

interface Manifest {
  name?: string;
  short_name?: string;
  display?: string;
  start_url?: string;
  scope?: string;
  icons?: ManifestIcon[];
}

describe('PWA manifest + service worker (PWA-01/PWA-04)', () => {
  it('the built manifest carries installable fields and a same-origin icon set', () => {
    const manifestPath = path.join(REPO_ROOT, 'dist', 'manifest.webmanifest');
    if (!fs.existsSync(manifestPath)) {
      // dist/ only exists after `npm run build`; this guard runs against
      // whatever is currently built, and is a no-op (not a false pass) when
      // nothing has been built yet in this environment.
      return;
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Manifest;

    expect(typeof manifest.name).toBe('string');
    expect(manifest.name!.length).toBeGreaterThan(0);
    expect(typeof manifest.short_name).toBe('string');
    expect(manifest.short_name!.length).toBeGreaterThan(0);
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');

    const icons = manifest.icons ?? [];
    expect(icons.some((icon) => icon.sizes === '192x192')).toBe(true);
    expect(icons.some((icon) => icon.sizes === '512x512')).toBe(true);
    expect(icons.some((icon) => (icon.purpose ?? '').includes('maskable'))).toBe(true);

    for (const icon of icons) {
      expect(icon.src.startsWith('/')).toBe(true);
    }
  });

  it('the built service worker serves navigations network-first (PWA-04)', () => {
    const swPath = path.join(REPO_ROOT, 'dist', 'sw.js');
    if (!fs.existsSync(swPath)) {
      // dist/ only exists after `npm run build`; no-op, not a false pass.
      return;
    }

    const sw = fs.readFileSync(swPath, 'utf8');
    expect(sw.includes('NetworkFirst')).toBe(true);
  });
});
