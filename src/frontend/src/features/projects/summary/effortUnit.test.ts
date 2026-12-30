import { describe, expect, it } from 'vitest';
import { effortWithUnit, rangeWithUnit, sumIn } from './effortUnit';

describe('the unit of effort', () => {
  it.each([
    [2529.0417, '2529.0 MH', '316.1 MD'],
    [0, '0.0 MH', '0.0 MD'],
    // 0.4 MH is 0.05 MD, which rounds up. Rounding first would give the same only by chance
    [0.4, '0.4 MH', '0.1 MD'],
    // 3.56 MH is shown as 3.6 MH, and 3.6 / 8 would be 0.5
    [3.56, '3.6 MH', '0.4 MD'],
    // From 10,000 on without decimals, in the unit that is shown
    [80_000, '80000 MH', '10000 MD'],
    [16_004, '16004 MH', '2000.5 MD'],
  ])('converts %d and then rounds it', (effort, inHours, inDays) => {
    expect(effortWithUnit('mh', effort)).toBe(inHours);
    expect(effortWithUnit('md', effort)).toBe(inDays);
  });

  it('shows the sum of entered numbers with at most two decimals', () => {
    expect(sumIn('mh', 1346.25)).toBe('1346.25');
    expect(sumIn('md', 1346.25)).toBe('168.28');
    expect(sumIn('md', 112)).toBe('14');
  });

  it('decides about the decimals of a range from the number in the unit', () => {
    expect(rangeWithUnit('mh', 2529.0417, { low: 2178.7, high: 2879.4 })).toBe('2179 to 2879 MH');
    expect(rangeWithUnit('md', 2529.0417, { low: 2178.7, high: 2879.4 })).toBe('272 to 360 MD');
    // 40 MH are 5 MD, which has decimals
    expect(rangeWithUnit('mh', 40, { low: 30, high: 50 })).toBe('30 to 50 MH');
    expect(rangeWithUnit('md', 40, { low: 30, high: 50 })).toBe('3.8 to 6.3 MD');
  });
});
