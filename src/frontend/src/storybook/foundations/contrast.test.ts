import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsAA, parseHex, relativeLuminance } from './contrast';

describe('parseHex', () => {
  it('parses six-digit hex', () => {
    expect(parseHex('#C31432')).toEqual({ r: 195, g: 20, b: 50 });
  });

  it('parses three-digit hex', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('ignores surrounding whitespace and case', () => {
    expect(parseHex('  #ffF8f0 ')).toEqual({ r: 255, g: 248, b: 240 });
  });

  it.each(['', '#', '#12', '#12345', '#GGGGGG', 'C31432', 'red', 'rgb(0 0 0)'])(
    'returns null for %j',
    (input) => {
      expect(parseHex(input)).toBeNull();
    },
  );
});

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBe(1);
  });

  it('uses the linear segment for dark channels', () => {
    // 10/255 = 0.0392 is below the 0.04045 knee, so the channel divides by 12.92
    expect(relativeLuminance({ r: 10, g: 10, b: 10 })).toBeCloseTo(0.003035, 6);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBe(21);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
  });

  it('matches the brand ink on paper value', () => {
    expect(Number(contrastRatio('#240B36', '#FFF8F0').toFixed(2))).toBe(16.95);
  });

  it('throws for an invalid color', () => {
    expect(() => contrastRatio('nope', '#FFFFFF')).toThrow();
  });
});

describe('meetsAA', () => {
  it('needs 4.5 for text', () => {
    expect(meetsAA(4.49, 'text')).toBe(false);
    expect(meetsAA(4.5, 'text')).toBe(true);
  });

  it('needs 3 for large text and UI', () => {
    expect(meetsAA(2.99, 'large-text')).toBe(false);
    expect(meetsAA(3, 'large-text')).toBe(true);
    expect(meetsAA(2.99, 'ui')).toBe(false);
    expect(meetsAA(3, 'ui')).toBe(true);
  });
});
