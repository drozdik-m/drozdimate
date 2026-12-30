import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { effortWithUnit, extraEffortIn, rangeWithUnit, sumIn } from './effortUnit';

describe('the unit of effort', () => {
  it.each([
    [2529.0417, '2,529.0 MH', '316.1 MD'],
    [0, '0.0 MH', '0.0 MD'],
    // 0.4 MH is 0.05 MD, which rounds up. Rounding first would give the same only by chance
    [0.4, '0.4 MH', '0.1 MD'],
    // 3.56 MH is shown as 3.6 MH, and 3.6 / 8 would be 0.5
    [3.56, '3.6 MH', '0.4 MD'],
    // From 10,000 on without decimals, in the unit that is shown
    [80_000, '80,000 MH', '10,000 MD'],
    [16_004, '16,004 MH', '2,000.5 MD'],
  ])('converts %d and then rounds it', (effort, inHours, inDays) => {
    expect(plainSpaces(effortWithUnit('mh', effort))).toBe(inHours);
    expect(plainSpaces(effortWithUnit('md', effort))).toBe(inDays);
  });

  it('keeps the number and its unit on one line, and lets a range break around "to"', () => {
    expect(effortWithUnit('mh', 2529)).toBe('2,529.0\u00a0MH');
    expect(rangeWithUnit('mh', 2529, { low: 2179, high: 2879 })).toBe('2,179 to 2,879\u00a0MH');
  });

  it('puts a plus before an extra effort that is more than 0 as it is shown', () => {
    expect(extraEffortIn('mh', 1460.4)).toBe('+1,460.4');
    expect(extraEffortIn('md', 1460.4)).toBe('+182.6');
    expect(extraEffortIn('mh', 0)).toBe('0.0');
    expect(extraEffortIn('mh', 0.04)).toBe('0.0');
    // 0.3 MH is less than a tenth of a man-day
    expect(extraEffortIn('mh', 0.3)).toBe('+0.3');
    expect(extraEffortIn('md', 0.3)).toBe('0.0');
  });

  it('shows the sum of entered numbers with at most two decimals', () => {
    expect(sumIn('mh', 1346.25)).toBe('1,346.25');
    expect(sumIn('md', 1346.25)).toBe('168.28');
    expect(sumIn('md', 112)).toBe('14');
  });

  it('decides about the decimals of a range from the number in the unit', () => {
    expect(plainSpaces(rangeWithUnit('mh', 2529.0417, { low: 2178.7, high: 2879.4 }))).toBe('2,179 to 2,879 MH');
    expect(plainSpaces(rangeWithUnit('md', 2529.0417, { low: 2178.7, high: 2879.4 }))).toBe('272 to 360 MD');
    // 40 MH are 5 MD, which has decimals
    expect(plainSpaces(rangeWithUnit('mh', 40, { low: 30, high: 50 }))).toBe('30 to 50 MH');
    expect(plainSpaces(rangeWithUnit('md', 40, { low: 30, high: 50 }))).toBe('3.8 to 6.3 MD');
  });
});
