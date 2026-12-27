import { describe, expect, it } from 'vitest';
import { joinLines, splitLines } from './lines';

describe('lines', () => {
  it.each(['\r\n', '\n', '\r', '\v', '\f', '\u0085', '\u2028', '\u2029'])('ends a line at %j', (lineBreak) => {
    expect(splitLines(`One${lineBreak}Two`)).toEqual(['One', 'Two']);
    expect(joinLines(`One${lineBreak}Two`)).toBe('One Two');
  });

  it('keeps empty lines and other spaces', () => {
    expect(splitLines('One\n\n Two\t')).toEqual(['One', '', ' Two\t']);
  });
});
