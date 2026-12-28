import { describe, expect, it } from 'vitest';
import { shortText } from './shortText';

describe('shortText', () => {
  it.each([
    ['a text that fits', 'x'.repeat(60), 'x'.repeat(60)],
    ['a long text after a word', `${'word '.repeat(20)}`, `${'word '.repeat(11)}word…`],
    ['a long address anywhere', `https://${'x'.repeat(100)}`, `https://${'x'.repeat(52)}…`],
    ['between characters of two code units', '😀'.repeat(61), `${'😀'.repeat(60)}…`],
  ])('cuts %s', (_, text, short) => {
    expect(shortText(text)).toBe(short);
  });
});
