import { describe, expect, it } from 'vitest';
import { parseDecimal } from './parseDecimal';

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

  it.each(['1 000', '+1', '-1', '1 MH', '1h', '1e3', '1.2.3', '1,2.3', '.', ',', 'two', '½', '٣', 'Infinity', '0x10'])(
    'refuses "%s" as no number',
    (text) => {
      expect(parseDecimal(text, 2)).toEqual({ problem: 'notANumber' });
    },
  );

  it.each(['1,000', '1.234', '1.500', '0.001'])('refuses the typed decimals of "%s"', (text) => {
    expect(parseDecimal(text, 2)).toEqual({ problem: 'tooManyDecimals' });
  });

  it('counts the decimals against the given limit', () => {
    expect(parseDecimal('2.6', 1)).toEqual({ value: 2.6 });
    expect(parseDecimal('2.65', 1)).toEqual({ problem: 'tooManyDecimals' });
    expect(parseDecimal('2.0', 0)).toEqual({ problem: 'tooManyDecimals' });
  });
});
