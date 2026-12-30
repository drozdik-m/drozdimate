import { describe, expect, it } from 'vitest';
import { parseDecimal, separatorsMessage, wholeNumberOf } from './parseDecimal';

describe('parseDecimal', () => {
  it.each([
    ['0', 0],
    ['2', 2],
    ['0.5', 0.5],
    ['0,5', 0.5],
    ['.5', 0.5],
    [',25', 0.25],
    ['2.', 2],
    ['1.50', 1.5],
    ['007', 7],
    ['  12,25  ', 12.25],
    ['1000', 1000],
  ])('reads "%s" as %d', (text, value) => {
    expect(parseDecimal(text, 2)).toEqual({ value });
  });

  it.each(['', '   '])('calls "%s" empty', (text) => {
    expect(parseDecimal(text, 2)).toEqual({ problem: 'empty' });
  });

  it.each(['1,00,000', '1,000 000', '1,000,5', '1 00', '12a', '+1', '-1', '1 MH', '1h', '1e3', '1.2.3', '1,2.3', '.', ',', 'two', '½', '٣', 'Infinity', '0x10'])(
    'refuses "%s" as no number',
    (text) => {
      expect(parseDecimal(text, 2)).toEqual({ problem: 'notANumber' });
    },
  );

  it.each(['0,125', '1.125', '1.234', '1.500', '0.001', '0,000', '1234,000', '1,346.255', '1 346,255'])('refuses the typed decimals of "%s"', (text) => {
    expect(parseDecimal(text, 2)).toEqual({ problem: 'tooManyDecimals' });
  });

  it.each([
    ['1,000', 1000],
    ['1 000', 1000],
    // The spaces of a copied number: one that does not break, a narrow one and a thin one
    ['1\u00a0000', 1000],
    ['1\u202f000', 1000],
    ['1\u2009000', 1000],
    ['  12,345  ', 12_345],
    ['1,346.25', 1346.25],
    ['1 346,25', 1346.25],
    ['1 346.5', 1346.5],
    ['1,000,000', 1_000_000],
    ['1 000 000', 1_000_000],
    ['1,125', 1125],
  ])('recognizes the thousands separators of "%s"', (text, value) => {
    expect(parseDecimal(text, 2)).toEqual({ problem: 'separators', value });
  });

  it('allows as many decimals after separators as without them', () => {
    expect(parseDecimal('1,000', 0)).toEqual({ problem: 'separators', value: 1000 });
    expect(parseDecimal('1,000.5', 0)).toEqual({ problem: 'tooManyDecimals' });
    // With three decimals, this is an ordinary number
    expect(parseDecimal('1,125', 3)).toEqual({ value: 1.125 });
  });

  it('counts the decimals against the given limit', () => {
    expect(parseDecimal('2.6', 1)).toEqual({ value: 2.6 });
    expect(parseDecimal('2.65', 1)).toEqual({ problem: 'tooManyDecimals' });
    expect(parseDecimal('2.0', 0)).toEqual({ problem: 'tooManyDecimals' });
  });
});

describe('separatorsMessage', () => {
  it('says how to type the number', () => {
    expect(separatorsMessage(1000)).toBe('Type the number without separators: 1000.');
    expect(separatorsMessage(1346.25)).toBe('Type the number without separators: 1346.25.');
  });
});

describe('wholeNumberOf', () => {
  it.each([
    ['20', 20],
    [' 20 ', 20],
    ['', undefined],
    ['2,5', undefined],
    ['20.0', undefined],
    ['1,000', undefined],
    ['12a', undefined],
  ])('reads "%s" as %s', (text, value) => {
    expect(wholeNumberOf(text)).toBe(value);
  });
});
