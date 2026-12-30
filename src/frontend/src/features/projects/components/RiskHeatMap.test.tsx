import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { plainSpaces } from '@/test/plainSpaces';
import { riskOverviewOf } from '../summary/projectSummary';
import { idOf, riskOf } from '../summary/summarySamples';
import { RiskHeatMap, type RiskHeatMapProps } from './RiskHeatMap';

const overview = riskOverviewOf(
  [riskOf('Bank is late', ['likely', 'major'], { id: 'r1', response: 'reduce' }), riskOf('Key person leaves', ['likely', 'major'], { impactMh: 10 }), riskOf('Not rated', null)],
  1000,
  idOf,
);

const renderMap = (props: Partial<RiskHeatMapProps> = {}) =>
  render(<RiskHeatMap projectId="p1" unit="mh" risks={overview} {...props} />, { wrapper: MemoryRouter });

const cell = (name: string) => screen.getByRole('button', { name });

describe('RiskHeatMap', () => {
  it('has one button for each cell with risks, named after its place, level and number', () => {
    renderMap();

    expect(screen.getAllByRole('button', { name: /risks?$/ })).toHaveLength(1);
    expect(cell('Likely, Major, High: 2 risks')).toHaveTextContent('High');
    expect(screen.getAllByRole('cell', { name: 'Low' }).length).toBeGreaterThan(0);
  });

  it('is paler where no risk is', () => {
    renderMap();

    expect(cell('Likely, Major, High: 2 risks').parentElement).not.toHaveClass(/Pale/);
    const empty = screen.getAllByRole('cell').filter((element) => /^(Low|Medium|High)$/.test(element.textContent) && !element.querySelector('button'));
    expect(empty).toHaveLength(15);
    for (const element of empty) {
      expect(element).toHaveClass(/Pale/);
    }
  });

  it('names the axes, and the steps with their percentages and explanations', () => {
    renderMap();

    expect(screen.getAllByRole('columnheader').map(({ textContent }) => plainSpaces(textContent))).toEqual([
      'Impact: extra effort if it happens',
      'Minor, 1 % 10 MH Lost in the noise. Nobody would change the plan.',
      'Moderate, 3 % 30 MH Noticeable. Some work has to be moved.',
      'Major, 10 % 100 MH The plan or the budget has to be agreed again.',
      'Severe, 25 % 250 MH The project itself is in question.',
    ]);
    expect(screen.getAllByRole('rowheader').map(({ textContent }) => plainSpaces(textContent))).toEqual([
      'Likely, 70 % We would be surprised if it did not happen.',
      'Possible, 40 % Almost as likely as not.',
      'Unlikely, 20 % One in five projects like this one.',
      'Rare, 5 % It has happened somewhere, but we do not expect it.',
    ]);
    expect(screen.getByRole('button', { name: 'About the risk matrix' }).closest('td')).toHaveTextContent('Likelihood: during this project');
  });

  it('has room for the figures beside it', () => {
    renderMap({ aside: <p>Figures</p> });

    expect(screen.getByText('Figures')).toBeInTheDocument();
  });

  it('opens the list of a cell, whose risks lead to their place', async () => {
    renderMap();
    await userEvent.click(cell('Likely, Major, High: 2 risks'));
    const list = await screen.findByRole('dialog', { name: 'Likely, Major, High: 2 risks' });

    // The number first, because the dots stop at five
    expect(list).toHaveTextContent(/^2 risks/);
    expect(within(list).getAllByRole('listitem').map((item) => plainSpaces(item.textContent))).toEqual([
      'Bank is late70.0 MH expected extra effort · Reduce',
      'Key person leaves7.0 MH expected extra effort · No response',
    ]);
    expect(within(list).getByRole('link', { name: 'Bank is late' })).toHaveAttribute('href', '/projects/p1/risks#risk-r1');
  });

  it.each([
    [1, '1 risk', 1, ''],
    [5, '5 risks', 5, ''],
    [6, '6 risks', 5, '+'],
    [500, '500 risks', 5, '+'],
  ])('shows %d risks as "%s", with up to five dots and then a plus', (count, name, dots, more) => {
    renderMap({ risks: riskOverviewOf(Array.from({ length: count }, (_, index) => riskOf(`R${index}`, ['rare', 'minor'])), 1000, idOf) });
    const button = cell(`Rare, Minor, Low: ${name}`);
    const mark = button.firstElementChild;

    expect(mark?.querySelectorAll('[class*=Dot_], [class$=Dot]')).toHaveLength(dots);
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark?.textContent).toBe(more);
    expect(button).toHaveTextContent(`${more}Low`);
  });

  it('follows the unit, and leaves out numbers that are not known', () => {
    const { rerender } = renderMap({ unit: 'md' });
    expect(plainSpaces(screen.getByRole('columnheader', { name: /^Major/ }).textContent)).toMatch(/^Major, 10 % 13 MD /);

    rerender(<RiskHeatMap projectId="p1" unit="mh" risks={{ ...overview, projectEffort: undefined }} />);
    expect(plainSpaces(screen.getByRole('columnheader', { name: /^Major/ }).textContent)).toMatch(/^Major, 10 % The plan/);
  });

  it('explains the matrix', async () => {
    renderMap();
    await userEvent.click(screen.getByRole('button', { name: 'About the risk matrix' }));

    expect(await screen.findByRole('dialog', { name: 'About the risk matrix' })).toHaveTextContent('1 risk is not rated, so it has no dot.');
  });
});
