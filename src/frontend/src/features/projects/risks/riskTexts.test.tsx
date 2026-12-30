import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { quoted, shown } from '@/test/specificationTexts';
import specification from '../../../../../../specs/012-project-risks/risk-texts.md?raw';
import {
  calculationText,
  certainText,
  impactText,
  introductionText,
  levelsText,
  likelihoodText,
  nothingEstimatedText,
  reserveNote,
  reserveText,
} from './riskTexts';

const lines = specification.split(/\r?\n/);

/** The quotes below a line such as "**Likelihood**" or "## Note beside the reserve", up to the next one */
function quotesOf(heading: string): string[] {
  const start = lines.indexOf(heading);
  if (start < 0) {
    throw new Error(`risk-texts.md has no line "${heading}".`);
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^(?:\*\*|## )/.test(line));
  // What stands between two quotes, such as "Then the table", ends a paragraph too
  return quoted((end < 0 ? rest : rest.slice(0, end)).map((line) => (line.startsWith('>') ? line : '>')));
}

function renderText(content: ReactNode) {
  render(<div data-testid="text">{content}</div>, { wrapper: MemoryRouter });
  return screen.getByTestId('text');
}

const both = (...texts: ReactNode[]) => texts.map((text, index) => <div key={index}>{text}</div>);

describe('the texts about risks', () => {
  it.each([
    ['Introduction', introductionText('Risks')],
    ['Likelihood', both(likelihoodText, certainText)],
    ['Impact', both(impactText, nothingEstimatedText)],
    ['The matrix', levelsText],
    ['From a cell to MH', calculationText],
    ['Risk reserve', reserveText],
  ])('are those of the specification: %s', (heading, content) => {
    const expected = quotesOf(`**${heading}**`);

    expect(expected.length).toBeGreaterThan(0);
    expect(shown(renderText(content))).toEqual(expected);
  });

  it('have the note beside the reserve, which leads to the explanation', () => {
    const note = renderText(reserveNote('p1'));

    expect(shown(note)).toEqual(quotesOf('## Note beside the reserve'));
    expect(within(note).getByRole('link', { name: 'How risks are rated' })).toHaveAttribute('href', '/projects/p1/settings/risks');
  });

  it('have one more point in the note beside the reserve only when a page adds it', () => {
    const points = (note: HTMLElement) => within(note).getAllByRole('listitem').map((point) => point.textContent);
    const before = points(renderText(reserveNote('p1')));
    cleanup();

    expect(points(renderText(reserveNote('p1', 'One more')))).toEqual([...before, 'One more']);
  });
});
