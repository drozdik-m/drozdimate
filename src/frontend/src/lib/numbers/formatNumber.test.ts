import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Decimals } from './formatNumber';

/** The module anew, with this language in the one place that names it */
async function numbersIn(locale: string) {
  vi.resetModules();
  vi.doMock('./numberLocale', () => ({ numberLocale: locale }));
  return import('./index');
}

afterEach(() => {
  vi.doUnmock('./numberLocale');
  vi.resetModules();
});

/** Spaces that do not break, written as normal ones to be readable here */
const readable = (text: string) => text.replace(/\u00a0/g, ' ');

// The numbers of FR-005, after rounding
const numbers: [number, Decimals, string, string][] = [
  [1346.25, { max: 2 }, '1,346.25', '1 346,25'],
  [4868, { max: 2 }, '4,868', '4 868'],
  [12_345, 0, '12,345', '12 345'],
  [0, 1, '0.0', '0,0'],
  [999.9, 1, '999.9', '999,9'],
  [1000, 1, '1,000.0', '1 000,0'],
  [2529, 1, '2,529.0', '2 529,0'],
  [10_000, 0, '10,000', '10 000'],
  [1_000_000, 0, '1,000,000', '1 000 000'],
  [2179, 0, '2,179', '2 179'],
  [8.3, 1, '8.3', '8,3'],
  [0.2, { max: 2 }, '0.2', '0,2'],
];

describe('formatNumber', () => {
  it.each(numbers)('writes %d with decimals %j as %s in English and %s in Czech', async (value, decimals, english, czech) => {
    const inEnglish = await numbersIn('en');
    expect(inEnglish.formatNumber(value, decimals)).toBe(english);

    const inCzech = await numbersIn('cs');
    expect(readable(inCzech.formatNumber(value, decimals))).toBe(czech);
  });

  it('writes whole numbers when nothing is said about decimals', async () => {
    const { formatNumber } = await numbersIn('en');
    expect(formatNumber(1000)).toBe('1,000');
  });

  it('separates thousands in Czech by a space that does not break', async () => {
    const { formatNumber } = await numbersIn('cs');
    expect(formatNumber(1000)).toBe('1\u00a0000');
  });
});

describe('the language of the numbers', () => {
  it('is English', async () => {
    const { numberLocale } = await vi.importActual<typeof import('./numberLocale')>('./numberLocale');
    expect(numberLocale).toBe('en');
  });
});

describe('roundHalfUp', () => {
  it.each([
    [1.4499999999999997, 1, 1.5],
    [0.25, 1, 0.3],
    [0.24, 1, 0.2],
    [2.5, 0, 3],
    [9_999.95, 1, 10_000],
    [1346.25, 2, 1346.25],
  ])('rounds %d to %d decimals: %d', async (value, decimals, rounded) => {
    const { roundHalfUp } = await numbersIn('en');
    expect(roundHalfUp(value, decimals)).toBe(rounded);
  });
});

describe('withUnit', () => {
  it('joins number and unit by a space that does not break', async () => {
    const { withUnit } = await numbersIn('en');
    expect(withUnit('2,529.0', 'MH')).toBe('2,529.0\u00a0MH');
    expect(withUnit('20', '%')).toBe('20\u00a0%');
  });
});

describe('formatPercent', () => {
  it('writes the number like all others and keeps the sign on its line', async () => {
    const inEnglish = await numbersIn('en');
    expect(inEnglish.formatPercent(20)).toBe('20\u00a0%');
    expect(inEnglish.formatPercent(8.3, 1)).toBe('8.3\u00a0%');

    const inCzech = await numbersIn('cs');
    expect(inCzech.formatPercent(8.3, 1)).toBe('8,3\u00a0%');
  });
});

describe('plainNumber', () => {
  it('has a point and no separators in every language', async () => {
    for (const locale of ['en', 'cs']) {
      const { plainNumber } = await numbersIn(locale);
      expect(plainNumber(12_345.12)).toBe('12345.12');
      expect(plainNumber(1000)).toBe('1000');
    }
  });
});
