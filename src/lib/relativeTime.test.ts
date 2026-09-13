// Deterministic tests — every case passes an explicit `nowMs`, never reads the
// clock, so this test's assertions hold under both the host timezone and
// `npm run test:tz` (TZ=America/Los_Angeles): relative-time bucketing and
// toLocaleString's calendar-year formatting are both wall-clock, not
// calendar-date, operations here (see relativeTime.ts's header comment).
import { describe, expect, it } from 'vitest';

import { formatExactTime, formatRelativeTime } from './relativeTime';

const NOW = new Date('2026-09-13T12:00:00Z').getTime();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatRelativeTime (D-02)', () => {
  it('30 seconds ago mentions "second"', () => {
    expect(formatRelativeTime(NOW - 30 * SECOND, NOW)).toContain('second');
  });

  it('4 minutes ago is exactly "4 minutes ago"', () => {
    expect(formatRelativeTime(NOW - 4 * MINUTE, NOW)).toBe('4 minutes ago');
  });

  it('1 minute ago is singular: "1 minute ago"', () => {
    expect(formatRelativeTime(NOW - 1 * MINUTE, NOW)).toBe('1 minute ago');
  });

  it('58 minutes ago is "58 minutes ago"', () => {
    expect(formatRelativeTime(NOW - 58 * MINUTE, NOW)).toBe('58 minutes ago');
  });

  it('2 hours ago is "2 hours ago"', () => {
    expect(formatRelativeTime(NOW - 2 * HOUR, NOW)).toBe('2 hours ago');
  });

  it('3 days ago is "3 days ago"', () => {
    expect(formatRelativeTime(NOW - 3 * DAY, NOW)).toBe('3 days ago');
  });

  it('clamps a future fromMs (clock skew) to the smallest past bucket rather than "in N minutes"', () => {
    const result = formatRelativeTime(NOW + 5 * MINUTE, NOW);
    expect(result).not.toContain('in ');
    expect(result).toContain('second');
  });
});

describe('formatExactTime (D-02)', () => {
  it('returns a non-empty string containing the four-digit year', () => {
    const result = formatExactTime(NOW);
    expect(result.length).toBeGreaterThan(0);
    expect(result).toMatch(/2026/);
  });
});
