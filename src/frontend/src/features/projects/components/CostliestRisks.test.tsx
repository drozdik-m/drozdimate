import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { plainSpaces } from '@/test/plainSpaces';
import { testProjectSummary } from '../summary/summarySamples';
import { CostliestRisks, type CostliestRisksProps } from './CostliestRisks';

const nothing = { state: 'loaded', entries: [], checkedCount: 0, limit: null } as const;
const four = { ...nothing, ...testProjectSummary.risksThatStandOut };

const renderList = (props: Partial<CostliestRisksProps> = {}) =>
  render(<CostliestRisks projectId="p1" unit="mh" standouts={four} {...props} />, { wrapper: MemoryRouter });

const cellsOf = (row: number) =>
  within(screen.getAllByRole('rowheader')[row].parentElement as HTMLElement)
    .getAllByRole('cell')
    .map(({ textContent }) => plainSpaces(textContent));

describe('CostliestRisks', () => {
  it('shows the level, the extra effort and its share, with the likelihood and impact below the text', () => {
    renderList();

    expect(screen.getAllByRole('rowheader')).toHaveLength(4);
    expect(cellsOf(2)).toEqual(['Medium risk', 'Extra effort MH 48.0', 'Of the project 1.9 %']);
    expect(plainSpaces(screen.getAllByRole('rowheader')[2].textContent)).toBe(`${four.entries[2].text} Possible 40 % × Moderate 120.0 MH`);
    expect(screen.getAllByRole('columnheader', { hidden: true }).map(({ textContent }) => textContent)).toEqual([
      'Level',
      'Risk',
      'Extra effort MH',
      'Of the project',
    ]);
  });

  it('leads to the risk', () => {
    renderList();

    expect(screen.getByRole('table', { name: 'Costliest on average' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: four.entries[2].text })).toHaveAttribute('href', `/projects/p1/risks#risk-${four.entries[2].id}`);
    expect(screen.queryByRole('button', { name: /^Show/ })).not.toBeInTheDocument();
  });

  it('shows the first five of seven, then all', async () => {
    const entries = Array.from({ length: 7 }, (_, index) => ({ ...four.entries[0], key: `risk-${index}` }));
    renderList({ standouts: { ...four, entries } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(5);

    await userEvent.click(screen.getByRole('button', { name: 'Show all 7' }));
    expect(screen.getAllByRole('rowheader')).toHaveLength(7);
  });

  it('shows man-days', () => {
    renderList({ unit: 'md' });

    expect(cellsOf(2)[1]).toBe('Extra effort MD 6.0');
    expect(plainSpaces(screen.getAllByRole('rowheader')[2].textContent)).toMatch(/× Moderate 15\.0 MD$/);
  });

  it('says that nothing stands out, that it is loading, or that it failed', () => {
    const { rerender } = renderList({ standouts: nothing });
    expect(screen.getByText('Nothing stands out.')).toBeInTheDocument();

    rerender(<CostliestRisks projectId="p1" unit="mh" standouts={{ state: 'loading' }} />);
    expect(screen.getByText('Checking the risks…')).toBeInTheDocument();

    rerender(<CostliestRisks projectId="p1" unit="mh" standouts={{ state: 'failed', onRetry: vi.fn(), retrying: false }} />);
    expect(screen.getByText('The risks could not be checked.')).toBeInTheDocument();
  });
});
