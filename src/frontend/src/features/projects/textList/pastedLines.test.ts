import { describe, expect, it } from 'vitest';
import { splitLines } from '@/lib/lines';
import { checkPasted, textsOfLines } from './pastedLines';

const textsOf = (pasted: string) => textsOfLines(splitLines(pasted));

describe('textsOfLines', () => {
  it.each(['\r\n', '\n', '\r', '\v', '\f', '\u0085', '\u2028', '\u2029'])('makes one text of each line after %j', (lineBreak) => {
    expect(textsOf(['One', 'Two', 'Three'].join(lineBreak))).toEqual(['One', 'Two', 'Three']);
  });

  it('leaves out empty lines and surrounding spaces', () => {
    expect(textsOf('\n  One\t\n \n\n\tTwo  \n')).toEqual(['One', 'Two']);
  });

  it.each(['-', '*', '+', '•', '·', '◦', '▪', '‣', '–'])('removes the bullet %s before a space or a tab', (mark) => {
    expect(textsOf(`${mark} One\n  ${mark}\tTwo`)).toEqual(['One', 'Two']);
  });

  it('removes the letter o before a tab, but not before a space', () => {
    expect(textsOf('o\tOne\no dva dny déle')).toEqual(['One', 'o dva dny déle']);
  });

  it('treats a line with nothing but a bullet as empty', () => {
    expect(textsOf('- One\n-\n - \no\t\n•\t\n- Two')).toEqual(['One', 'Two']);
  });

  it.each([
    ['1. One\n2. Two\n3. Three', ['One', 'Two', 'Three']],
    ['1) One\n\n2) Two', ['One', 'Two']],
    ['9.\tNine\n10.\tTen', ['Nine', 'Ten']],
    ['99. One\n100. Two', ['One', 'Two']],
  ])('removes numbers that count up from %j', (pasted, texts) => {
    expect(textsOf(pasted)).toEqual(texts);
  });

  it.each([
    'Start 1. 10. 2026\n1. 10. 2026',
    '1. 10. 2026 the contract ends\n1. 12. 2026 the licence ends',
    '1. One\n3. Three',
    '1. One\nTwo',
    '2. Two\n1. One',
    '1000. One\n1001. Two',
    '10. etapa\n10. patro',
    '1.One\n2.Two',
  ])('keeps the numbers of %j', (pasted) => {
    expect(textsOf(pasted)).toEqual(pasted.split('\n'));
  });

  it('removes only one mark', () => {
    expect(textsOf('- - One\n- 1. Two\n- 2. Three')).toEqual(['- One', '1. Two', '2. Three']);
    expect(textsOf('1. - One\n2. 2. Two')).toEqual(['- One', '2. Two']);
  });

  it('keeps what only looks like a mark', () => {
    expect(textsOf('-5 °C in the warehouse\n3 languages\n*Azure* only\n+420 numbers')).toEqual([
      '-5 °C in the warehouse',
      '3 languages',
      '*Azure* only',
      '+420 numbers',
    ]);
  });
});

describe('checkPasted', () => {
  const limits = { maxCount: 10, maxLength: 20 };

  it('sets texts apart that are too long, after their marks are gone', () => {
    const longest = 't'.repeat(limits.maxLength);
    const texts = textsOf(`- ${longest}\n- ${longest}t\n- Short`);

    expect(checkPasted(texts, 0, limits)).toEqual({ fits: true, texts: [longest, 'Short'], tooLong: [`${longest}t`] });
  });

  it('says how many still fit, counting texts that are too long', () => {
    const tooLong = 't'.repeat(limits.maxLength + 1);

    expect(checkPasted(['One', tooLong], limits.maxCount - 2, limits)).toMatchObject({ fits: true });
    expect(checkPasted(['One', tooLong], limits.maxCount - 1, limits)).toEqual({ fits: false, left: 1 });
    expect(checkPasted(['One'], limits.maxCount + 3, limits)).toEqual({ fits: false, left: 0 });
  });
});
