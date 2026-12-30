import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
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

  it('counts the risks by level', () => {
    renderMap();

    expect(['2 High', '0 Medium', '0 Low', '1 not rated'].map((text) => screen.getByText(text))).toHaveLength(4);
  });

  it('opens the list of a cell, whose risks lead to their place', async () => {
    renderMap();
    await userEvent.click(cell('Likely, Major, High: 2 risks'));
    const list = await screen.findByRole('dialog', { name: 'Likely, Major, High: 2 risks' });

    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Bank is late70.0 MH expected extra effort · Reduce',
      'Key person leaves7.0 MH expected extra effort · No response',
    ]);
    expect(within(list).getByRole('link', { name: 'Bank is late' })).toHaveAttribute('href', '/projects/p1/risks#risk-r1');
  });

  it('shows at most eight dots, then the number', () => {
    const risksIn = (count: number) => riskOverviewOf(Array.from({ length: count }, (_, index) => riskOf(`R${index}`, ['rare', 'minor'])), 1000, idOf);
    const { rerender } = renderMap({ risks: risksIn(8) });
    expect(cell('Rare, Minor, Low: 8 risks')).toHaveTextContent(/^Low$/);
    expect(cell('Rare, Minor, Low: 8 risks').firstElementChild?.children).toHaveLength(8);

    rerender(<RiskHeatMap projectId="p1" unit="mh" risks={risksIn(9)} />);
    expect(cell('Rare, Minor, Low: 9 risks')).toHaveTextContent(/^9 risks$/);
    expect(cell('Rare, Minor, Low: 9 risks').firstElementChild?.children).toHaveLength(8);
  });

  it('follows the unit, and leaves out numbers that are not known', () => {
    const { rerender } = renderMap({ unit: 'md' });
    expect(screen.getByRole('columnheader', { name: /^Major/ })).toHaveTextContent('about 13 MD');

    rerender(<RiskHeatMap projectId="p1" unit="mh" risks={{ ...overview, projectEffort: undefined }} />);
    expect(screen.getByRole('columnheader', { name: /^Major/ })).not.toHaveTextContent('about');
  });

  it('explains the matrix', async () => {
    renderMap();
    await userEvent.click(screen.getByRole('button', { name: 'About the risk matrix' }));

    expect(await screen.findByRole('dialog', { name: 'About the risk matrix' })).toHaveTextContent('1 risk is not rated, so it has no dot.');
  });
});
