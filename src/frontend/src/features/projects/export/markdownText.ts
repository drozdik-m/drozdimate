import { splitLines } from '@/lib/lines';

// Typed text in Markdown (017 FR-015, contracts/markdown.md): rendered, it reads exactly as typed, and it never starts a block

/** Typed text where only one line is possible, such as a name. Line breaks become spaces */
export const markdownLine = (typed: string): string => escapeLine(splitLines(typed).map(trimLine).filter(Boolean).join(' '));

/** Typed text in a heading, where number signs at the end would be taken for a part of the heading */
export const markdownHeading = (typed: string): string => markdownLine(typed).replace(/(^|\s)(#+)$/, '$1\\$2');

/** The lines of a typed text, without empty ones at both ends. Every line break stays one when the text is rendered */
export function markdownLines(typed: string): string[] {
  const lines = splitLines(typed).map((line) => escapeLine(trimLine(line)));
  while (lines[0] === '') {
    lines.shift();
  }
  while (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines.map((line, index) => (line && lines[index + 1] ? line + lineBreak : line));
}

/** At the end of a line that is followed by another one. Without it, both would be one line */
export const lineBreak = '  ';

/** Four spaces at the beginning would start a code block */
const trimLine = (line: string) => line.replace(/^[ \t]+|[ \t]+$/g, '');

const escapeLine = (line: string) =>
  line
    .split(/(\s+)/)
    .map(escapeWord)
    .join('')
    // What would start a heading, a quote or a list, or make a heading or a table of the line above
    .replace(/^([#>+=-]|:(?=-))/, '\\$1')
    .replace(/^(\d+)([.)])/, '$1\\$2');

function escapeWord(word: string): string {
  const escaped = word
    .replace(/[\\`*[\]<~|]/g, '\\$&')
    // Inside a word, as in snake_case, it means nothing
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/&(?=#?\w+;)/g, '&amp;');
  // GitHub Markdown makes links of addresses, and shows a backslash in one instead of using it. So this word must not become a link
  return escaped === word
    ? word
    : escaped
        .replace(/(https?|ftp|mailto|xmpp):/gi, '$1\\:')
        .replace(/www\./gi, 'www\\.')
        .replace(/@/g, '\\@');
}
