import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDuration } from '../../client/src/format.js';

const MIN = 60_000;

describe('formatDuration', () => {
  it.each([
    [90 * MIN, '1h 30m'],
    [5_400_000, '1h 30m'],
    [30 * 1000, '0m'],
    [0, '0m'],
    [45 * MIN, '45m'],
    [2 * 60 * MIN, '2h 0m'],
    [(24 * 60 + 5) * MIN, '1d 0h 5m'],
    [null, '—'],
  ])('REQ-F-021: %s ms → "%s"', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe('formatDateTime', () => {
  it('returns "—" for a missing value', () => {
    expect(formatDateTime(null)).toBe('—');
  });

  it('formats an ISO time as a non-empty local string', () => {
    expect(formatDateTime('2026-12-22T10:00:00.000Z')).toMatch(/2026/);
  });
});
