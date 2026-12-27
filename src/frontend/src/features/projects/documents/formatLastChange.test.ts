import { describe, expect, it } from 'vitest';
import { formatLastChange } from './formatLastChange';

/** The moment that is this date and time where the test runs */
const local = (...parts: [number, number, number, number, number]) => new Date(...parts).toISOString();

describe('formatLastChange', () => {
  it('shows day, month, year and the time of the reader', () => {
    expect(formatLastChange(local(2026, 11, 27, 14, 5))).toBe('27 Dec 2026, 14:05');
  });

  it('shows short months and times with two digits', () => {
    expect(formatLastChange(local(2026, 8, 3, 7, 9))).toBe('3 Sep 2026, 07:09');
  });

  it('shows midnight as 00:00', () => {
    expect(formatLastChange(local(2027, 0, 1, 0, 0))).toBe('1 Jan 2027, 00:00');
  });

  it('reads a time with an offset', () => {
    const utc = formatLastChange('2026-12-27T13:05:00Z');
    expect(formatLastChange('2026-12-27T14:05:00.1234567+01:00')).toBe(utc);
  });
});
