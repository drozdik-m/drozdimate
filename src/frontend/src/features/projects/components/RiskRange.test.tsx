import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { testProjectSummary } from '../summary/summarySamples';
import { RiskRange, type RiskRangeProps } from './RiskRange';

const testProject = { state: 'loaded', cases: [], riskCount: 0, notRatedCount: 0, ...testProjectSummary.riskRange } as const;

const renderRange = (props: Partial<RiskRangeProps> = {}) =>
  render(<RiskRange projectId="p1" unit="mh" range={testProject} {...props} />, { wrapper: MemoryRouter });

const rows = () => screen.getAllByRole('row').map((row) => Array.from(row.children, (cell) => cell.textContent).join(' | '));

describe('RiskRange', () => {
  it('shows the three cases, and how many risks do not count', () => {
    renderRange();

    expect(rows()).toEqual([
      ' | Extra effort MH | Project without warranty MH | Project with warranty MH',
      'No risk happens | 0.0 | 2529.0 | 3034.9',
      'On average | 404.6 | 2933.6 | 3439.4',
      'Every risk happens | 1460.4 | 3989.4 | 4495.2',
    ]);
    expect(screen.getByText('2 of 11 risks do not count, because they are not rated.')).toBeInTheDocument();
  });

  it('follows the unit, and has the singular for one risk', () => {
    renderRange({ unit: 'md', range: { ...testProject, notRatedCount: 1 } });

    expect(rows()[2]).toBe('On average | 50.6 | 366.7 | 429.9');
    expect(screen.getByText('1 of 11 risks does not count, because it is not rated.')).toBeInTheDocument();
  });

  it('says that no risk counts instead of showing 0', () => {
    renderRange({ range: { ...testProject, cases: [] } });

    expect(screen.getByText('No risk counts yet. Rate your risks to see the range.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Risks' })).toHaveAttribute('href', '/projects/p1/risks');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('explains itself, also while its numbers are not known', async () => {
    const onRetry = vi.fn();
    renderRange({ range: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole('button', { name: 'About the possible risk range' }));
    const note = await screen.findByRole('dialog', { name: 'About the possible risk range' });
    expect(within(note).getByText('sum of all impacts')).toBeInTheDocument();
  });
});
