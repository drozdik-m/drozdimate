import { describe, expect, it } from 'vitest';
import type { ThreePointEstimate } from '../api';
import { defaultEstimation } from '../limits';
import { effortOf, effortText, expectedEffort, expectedText, rangeOf, rangeText } from './effort';

describe('expectedEffort', () => {
  it.each([
    [1, 2, 6, 2.5],
    [0.5, 1, 1.5, 1],
    [3, 3, 3, 3],
    [0, 0, 0, 0],
    [0, 0, 6, 1],
  ])('of %d / %d / %d is %d', (optimistic, mostLikely, pessimistic, expected) => {
    expect(expectedEffort({ optimistic, mostLikely, pessimistic })).toBeCloseTo(expected, 12);
  });
});

describe('rangeOf', () => {
  const estimate = ([optimistic, mostLikely, pessimistic]: readonly number[]): ThreePointEstimate => ({ optimistic, mostLikely, pessimistic });
  const times = (count: number) => Array.from({ length: count }, () => [1, 2, 6]);

  // The table of FR-018, in its order
  it.each([
    [times(1), 0.2, 6, 80, '2.5', '1.4 to 3.6'],
    [times(10), 0.2, 6, 80, '25.0', '19 to 31'],
    [times(10), 0, 6, 80, '25.0', '22 to 28'],
    [times(10), 1, 6, 80, '25.0', '14 to 36'],
    [times(10), 0.2, 2.6, 80, '25.0', '12 to 38'],
    [times(10), 0.2, 6, 95, '25.0', '16 to 34'],
    [times(300), 0.2, 6, 80, '750.0', '606 to 894'],
    [[[1, 2, 6], [0.5, 1, 1.5], [3, 3, 3], [0, 0, 0]], 0.2, 6, 80, '6.5', '5.4 to 7.6'],
    [[[0, 0, 6]], 0.2, 6, 80, '1.0', '0.0 to 2.3'],
  ])('row %#: correlation %d, divisor %d, confidence %d', (numbers, ...row) => {
    const [correlation, spreadDivisor, rangeConfidence, expected, range] = row;
    const efforts = numbers.map((each) => effortOf(estimate(each), { spreadDivisor }));
    const total = efforts.reduce((sum, effort) => sum + effort.expected, 0);

    expect(expectedText(total)).toBe(expected);
    expect(rangeText(total, rangeOf(efforts, { correlation, spreadDivisor, rangeConfidence }) ?? { low: NaN, high: NaN })).toBe(range);
  });

  it('knows nothing but the expected effort and the uncertainty of each item', () => {
    expect(rangeOf([{ expected: 4, uncertainty: 0 }, { expected: 8, uncertainty: 0 }], defaultEstimation)).toEqual({ low: 12, high: 12 });
  });

  it('has no range without items', () => {
    expect(rangeOf([], defaultEstimation)).toBeUndefined();
  });
});

describe('effortText', () => {
  it.each([
    [0, '0'],
    [2, '2'],
    [2.5, '2.5'],
    [999.99, '999.99'],
    [1000.25, '1,000.25'],
    [1346.25, '1,346.25'],
    [4868, '4,868'],
    [0.1 + 0.2, '0.3'],
    [9_999.99, '9,999.99'],
    [9_999.996, '10,000'],
    [12_345.12, '12,345'],
    [12_345.67, '12,346'],
    [1_000_000, '1,000,000'],
  ])('writes %d as %s', (value, text) => {
    expect(effortText(value)).toBe(text);
  });
});

describe('expectedText', () => {
  it.each([
    [0, '0.0'],
    [2.5, '2.5'],
    [17 / 3, '5.7'],
    [9.94, '9.9'],
    [9.96, '10.0'],
    [10, '10.0'],
    [999.94, '999.9'],
    [999.95, '1,000.0'],
    [2529, '2,529.0'],
    [9_999.94, '9,999.9'],
    [9_999.95, '10,000'],
    [10_000, '10,000'],
    [1_000_000, '1,000,000'],
  ])('writes %d as %s', (value, text) => {
    expect(expectedText(value)).toBe(text);
  });

  it('rounds halves up, also when the binary sum is a little lower', () => {
    const items = Array.from({ length: 3 }, () => expectedEffort({ optimistic: 0.47, mostLikely: 0.48, pessimistic: 0.51 }));

    expect(expectedText(items.reduce((sum, effort) => sum + effort, 0))).toBe('1.5');
    expect(expectedText(0.25)).toBe('0.3');
  });
});

describe('rangeText', () => {
  it.each([
    [2.5, { low: 1.4317, high: 3.5683 }, '1.4 to 3.6'],
    [25, { low: 19.35, high: 30.65 }, '19 to 31'],
    [1, { low: 0, high: 2.282 }, '0.0 to 2.3'],
    [12, { low: 12, high: 12 }, '12 to 12'],
    [9.94, { low: 9, high: 11 }, '9.0 to 11.0'],
    [9.96, { low: 9, high: 11 }, '9 to 11'],
    [20_000, { low: 18_000.4, high: 21_999.5 }, '18,000 to 22,000'],
    [2529, { low: 2179.2, high: 2878.8 }, '2,179 to 2,879'],
  ])('beside %d writes %o as %s', (expected, range, text) => {
    expect(rangeText(expected, range)).toBe(text);
  });
});
