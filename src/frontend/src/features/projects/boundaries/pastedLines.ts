import { boundaryTextMaxLength, maxBoundaries } from '../limits';

// Lists copied from documents, mails and spreadsheets, one boundary per line (FR-020)

/** One bullet with the space after it. Word writes the second level of a list as the letter o with a tab */
const bullet = /^(?:[-*+•·◦▪‣–][ \t]|o\t)\s*/;
const onlyBullet = /^(?:[-*+•·◦▪‣–]|o\t)\s*$/;
const number = /^(\d{1,3})[.)][ \t]\s*(?=\S)/;

/** Numbers of a list count up. Others, as in "1. 10. 2026", belong to the text */
function areNumbered(lines: readonly string[]): boolean {
  const numbers = lines.map((line) => Number(number.exec(line)?.[1] ?? NaN));
  return numbers.every((value, index) => !Number.isNaN(value) && (index === 0 || value === numbers[index - 1] + 1));
}

/** The texts in pasted lines: without empty lines, surrounding spaces and one list mark each */
export function textsOfLines(lines: readonly string[]): string[] {
  const filled = lines.map((line) => line.trimStart()).filter((line) => line !== '' && !onlyBullet.test(line));
  const mark = areNumbered(filled) ? number : bullet;
  return filled.map((line) => line.replace(mark, '').trim());
}

export type PastedTexts =
  /** Nothing is added; `left` more would fit */
  | { fits: false; left: number }
  /** Texts that are too long are not sent. They become rows that are not saved */
  | { fits: true; texts: string[]; tooLong: string[] };

/** Checks texts against the limits before anything is added. `count` are the boundaries the project has */
export function checkPasted(texts: readonly string[], count: number): PastedTexts {
  const left = Math.max(0, maxBoundaries - count);
  if (texts.length > left) {
    return { fits: false, left };
  }
  const isTooLong = (text: string) => text.length > boundaryTextMaxLength;
  return { fits: true, texts: texts.filter((text) => !isTooLong(text)), tooLong: texts.filter(isTooLong) };
}
