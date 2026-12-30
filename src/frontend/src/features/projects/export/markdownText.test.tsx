import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MarkdownRenderer from '@/components/ui/MarkdownView/MarkdownRenderer';
import { splitLines } from '@/lib/lines';
import { markdownHeading, markdownLine, markdownLines } from './markdownText';

/** Renders Markdown as the view of a document does. `selector` names the elements whose texts are read */
function renderMarkdown(source: string, selector = 'p') {
  const { container, unmount } = render(<MarkdownRenderer source={source} />);
  container.querySelectorAll('br').forEach((element) => element.replaceWith('\n'));
  // Links tell assistive technology that they open a new tab
  const textOf = (element: Element) => element.textContent.replace(/ \(opens in a new tab\)/g, '');
  const result = {
    /** What a person reads. The renderer puts a line break of its own after each <br> */
    text: textOf(container).replace(/\n+/g, '\n').trim(),
    tags: Array.from(new Set(Array.from(container.querySelectorAll('*'), (element) => element.tagName.toLowerCase()))),
    texts: Array.from(container.querySelectorAll(selector), textOf),
  };
  unmount();
  return result;
}

describe('a text on one line', () => {
  it.each([
    ['an ordinary text stays', 'Login & registration (2 steps), 50 % – "done"!', 'Login & registration (2 steps), 50 % – "done"!'],
    ['a name with underscores stays', 'snake_case_name', 'snake_case_name'],
    ['a web address stays', 'See https://example.com/a_b?x=1&y=2.', 'See https://example.com/a_b?x=1&y=2.'],
    ['an e-mail address stays', 'jana@example.com', 'jana@example.com'],
    ['markup', '<b>důležité</b>', '\\<b>důležité\\</b>'],
    ['a pipe', 'a | b', 'a \\| b'],
    ['emphasis', '*a* _b_ ~~c~~ `d`', '\\*a\\* \\_b\\_ \\~\\~c\\~\\~ \\`d\\`'],
    ['a link', '[a](b)', '\\[a\\](b)'],
    ['a backslash', 'C:\\Temp', 'C:\\\\Temp'],
    ['an entity', '&lt; &#60; & AT&T', '&amp;lt; &amp;#60; & AT&T'],
    ['a heading', '# Heading', '\\# Heading'],
    ['a quote', '> a', '\\> a'],
    ['a list', '- a', '\\- a'],
    ['a list with plus', '+ a', '\\+ a'],
    ['a numbered list', '1. a', '1\\. a'],
    ['a numbered list with a bracket', '12) a', '12\\) a'],
    ['a line below a heading', '===', '\\==='],
    ['the second line of a table', ':-:', '\\:-:'],
    ['an address with special characters', 'https://x.cz/~user', 'https\\://x.cz/\\~user'],
    ['an address without a protocol', 'www.x.cz/*', 'www\\.x.cz/\\*'],
    ['an e-mail address with special characters', '_a@b.cz', '\\_a\\@b.cz'],
    ['line breaks', 'One\r\n  Two\u2028Three', 'One Two Three'],
    ['spaces around', ' \t a ', 'a'],
  ])('%s', (_, typed, expected) => {
    expect(markdownLine(typed)).toBe(expected);
  });

  it('keeps number signs at the end of a heading', () => {
    expect(markdownHeading('C #')).toBe('C \\#');
    expect(markdownHeading('C#')).toBe('C#');
    expect(renderMarkdown(`## ${markdownHeading('C ##')}`, 'h4').texts).toEqual(['C ##']);
    expect(renderMarkdown(`## ${markdownHeading('#')}`, 'h4').texts).toEqual(['#']);
  });
});

describe('a text with several lines', () => {
  it('keeps every line break, but not the spaces and empty lines around', () => {
    expect(markdownLines('\n \nOne \n\tTwo\n\n\n    Three\n# Four\n\n')).toEqual(['One  ', 'Two', '', '', 'Three  ', '\\# Four']);
  });

  it.each(['', ' ', '\n\t\n'])('has no lines without content: %j', (typed) => {
    expect(markdownLines(typed)).toEqual([]);
  });

  it('never starts a block', () => {
    const typed = '# Heading\n===\n- a\n+ b\n* c\n1. d\n> e\n```\n    code\n| a | b |\n| --- | --- |\n---\n[x]: y\n<div>\n***\n~~~';
    const { text, tags } = renderMarkdown(markdownLines(typed).join('\n'));

    expect(text).toBe(typed.replace('    code', 'code'));
    expect(tags).toEqual(['p']);
  });
});

describe('random texts', () => {
  const pieces = [
    ...'\\`*_[]<>~|#-+=&!():;.,/@"\'$%^{}?',
    ...['  ', ' ', ' ', '\t', 'a', 'b1', 'Ž', '💧', '1.', '2)', '&lt;', '&#35;', '&copy', '<b>', '</b>', '<!--', '-->', '```', '~~~', '---', '***', '===', '__', '~~'],
    ...['https://x.cz/', 'http://', 'www.x.cz', 'ftp://a.b', 'mailto:', 'xmpp:a@b.cz', 'a@b.cz', 'x_y', '![', '](', '[^1]', '[ ]', '| - |', ':-:', 'HTTPS://Y.CZ/_'],
  ];

  /** Always the same texts, so a failure can be repeated */
  function randomTexts(count: number, separators: readonly string[] = []): string[] {
    let state = 20_261_230;
    const next = (limit: number) => {
      state = (state * 48_271) % 2_147_483_647;
      return state % limit;
    };
    const all = [...pieces, ...separators];
    return Array.from({ length: count }, () => Array.from({ length: 1 + next(12) }, () => all[next(all.length)]).join(''));
  }

  const asRead = (typed: string) => typed.trim().replace(/[ \t]+/g, ' ');

  // Many texts in one rendering, because each rendering has a price of its own
  it('read as typed in a list, a table and a heading', () => {
    const texts = randomTexts(1_500).filter((typed) => typed.trim() !== '');
    const read = (source: string, selector: string) => renderMarkdown(source, selector).texts.map(asRead);
    const expected = texts.map(asRead);

    expect(read(texts.map((typed) => `- ${markdownLine(typed)}`).join('\n'), 'li')).toEqual(expected);
    expect(read(['| a |', '| --- |', ...texts.map((typed) => `| ${markdownLine(typed)} |`)].join('\n'), 'tbody td')).toEqual(expected);
    expect(read(texts.map((typed) => `### ${markdownHeading(typed)}`).join('\n\n'), 'h5')).toEqual(expected);
  }, 20_000);

  it('read as typed with several lines in a quote', () => {
    for (const typed of randomTexts(400, ['\n', '\n', '\n', '\n    '])) {
      const lines = splitLines(typed).map(asRead).filter(Boolean);
      const quote = markdownLines(typed).map((line) => `> ${line}`);
      if (lines.length > 0) {
        expect(renderMarkdown(quote.join('\n')).text.split('\n').map(asRead).filter(Boolean)).toEqual(lines);
      }
    }
  }, 20_000);
});
