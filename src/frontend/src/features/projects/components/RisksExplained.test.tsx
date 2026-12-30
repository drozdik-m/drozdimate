import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { plainSpaces } from '@/test/plainSpaces';
import { RisksExplained } from './RisksExplained';

const renderExplained = (expectedEffort: number | null | undefined) =>
  render(<RisksExplained projectId="p1" expectedEffort={expectedEffort} />, { wrapper: MemoryRouter });

const rowsOf = (region: string) =>
  within(screen.getByRole('region', { name: region }))
    .getAllByRole('row')
    .map((row) => Array.from(row.children, (cell) => plainSpaces(cell.textContent)).join(' | '));

describe('RisksExplained', () => {
  it('shows both scales with their percentages and explanations', () => {
    renderExplained(1000);

    expect(rowsOf('Likelihoods')).toEqual([
      'Likelihood | Used in calculations | Explanation',
      'Rare | 5 % | It has happened somewhere, but we do not expect it.',
      'Unlikely | 20 % | One in five projects like this one.',
      'Possible | 40 % | Almost as likely as not.',
      'Likely | 70 % | We would be surprised if it did not happen.',
    ]);
    expect(rowsOf('Impacts')).toEqual([
      'Impact | Used in calculations | In this project | Explanation',
      'Minor | 1 % | about 10 MH | Lost in the noise. Nobody would change the plan.',
      'Moderate | 3 % | about 30 MH | Noticeable. Some work has to be moved.',
      'Major | 10 % | about 100 MH | The plan or the budget has to be agreed again.',
      'Severe | 25 % | about 250 MH | The project itself is in question.',
    ]);
  });

  it.each([
    [null, 1],
    [undefined, 0],
  ])('leaves out the project when its effort is %s', (expectedEffort, hints) => {
    renderExplained(expectedEffort);

    expect(rowsOf('Impacts')[1]).toBe('Minor | 1 % | Lost in the noise. Nobody would change the plan.');
    expect(screen.queryAllByText('Estimate some work items to see the impact in MH.')).toHaveLength(hints);
  });

  it('shows the matrix for reading only', () => {
    renderExplained(1000);
    const matrix = screen.getByRole('table', { name: 'Levels of risks' });

    expect(within(matrix).getAllByRole('cell').filter((cell) => /^(?:Low|Medium|High)$/.test(cell.textContent))).toHaveLength(16);
    expect(within(matrix).queryAllByRole('button', { pressed: false })).toHaveLength(0);
  });

  it('leads to the risks of the project', () => {
    renderExplained(1000);

    expect(screen.getByRole('link', { name: 'Risks' })).toHaveAttribute('href', '/projects/p1/risks');
  });
});
