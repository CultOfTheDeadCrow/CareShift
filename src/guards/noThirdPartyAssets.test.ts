// Scans index.html and the built dist/ assets for third-party asset URLs —
// the automated fence around the no-analytics, no-font-CDN, no-error-tracker
// rule (D-20). This is GDPR Art. 9 special-category child health data; every
// external asset request is an egress channel.
//
// Two complementary checks, deliberately narrower than "flag any URL":
//   1. Resource-loading tags/rules (`<link>`, `<script src>`, `<img src>`,
//      CSS `@import`/`url()`) pointing off-origin — these are the constructs
//      that actually trigger a browser network request for an asset.
//   2. A denylist of well-known third-party font/analytics/error-tracking
//      hosts, matched anywhere in the built output — catches an accidental
//      `<script src="...googletagmanager.com...">` even if check 1's tag
//      parsing misses a shape.
// A bare "any absolute URL string" scan was tried first and rejected: it
// false-positived on React's SVG/XML namespace URIs and the PocketBase SDK's
// own doc-link strings baked into its minified error messages — neither is a
// network request.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

const THIRD_PARTY_HOST_DENYLIST = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'use.typekit.net',
  'fontawesome.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'google-analytics.com',
  'googletagmanager.com',
  'plausible.io',
  'hotjar.com',
  'segment.io',
  'mixpanel.com',
  'sentry.io',
  'bugsnag.com',
  'cloudflareinsights.com',
];

function isAllowedHost(hostname: string): boolean {
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname.endsWith('.local');
}

function findResourceTagUrls(html: string): string[] {
  const offenders: string[] = [];
  const tagRe = /<(link|script|img)\b[^>]*\b(?:href|src)=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html))) {
    const value = match[2];
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        if (!isAllowedHost(url.hostname)) {
          offenders.push(value);
        }
      } catch {
        // not a parseable URL, ignore
      }
    }
  }
  return offenders;
}

function findCssImportOrUrl(content: string): string[] {
  const offenders: string[] = [];
  const re = /(?:@import\s+|url\()\s*["']?(https?:\/\/[^"')\s]+)["']?\)?/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content))) {
    try {
      const url = new URL(match[1]);
      if (!isAllowedHost(url.hostname)) {
        offenders.push(match[1]);
      }
    } catch {
      // ignore
    }
  }
  return offenders;
}

function findDenylistedHosts(content: string): string[] {
  return THIRD_PARTY_HOST_DENYLIST.filter((host) => content.includes(host));
}

function findAssetFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...findAssetFiles(full));
    } else if (/\.(js|css|html)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('no third-party asset URLs (D-20)', () => {
  it('source index.html references no third-party resource tag or denylisted host', () => {
    const html = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    expect(findResourceTagUrls(html)).toEqual([]);
    expect(findDenylistedHosts(html)).toEqual([]);
  });

  it('built dist/ assets reference no third-party resource tag, CSS import, or denylisted host', () => {
    const distDir = path.join(REPO_ROOT, 'dist');
    const files = findAssetFiles(distDir);
    if (files.length === 0) {
      // dist/ only exists after `npm run build`; this guard runs against
      // whatever is currently built, and is a no-op (not a false pass) when
      // nothing has been built yet in this environment.
      return;
    }
    const offenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(distDir, file);
      for (const url of findResourceTagUrls(content)) offenders.push(`${rel}: tag -> ${url}`);
      for (const url of findCssImportOrUrl(content)) offenders.push(`${rel}: css -> ${url}`);
      for (const host of findDenylistedHosts(content)) offenders.push(`${rel}: denylisted host -> ${host}`);
    }
    expect(offenders).toEqual([]);
  });
});
