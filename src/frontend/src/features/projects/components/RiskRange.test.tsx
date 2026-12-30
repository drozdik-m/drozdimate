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
  it('shows the three cases, with a plus before what comes on top', () => {
    renderRange();

    expect(rows()).toEqual([
      'If risks happen | Extra MH | Without warranty | With warranty',
      'No risk | 0.0 | 2,529.0 | 3,034.9',
      'On average | +404.6 | 2,933.6 | 3,439.4',
      'Every risk | +1,460.4 | 3,989.4 | 4,495.2',
    ]);
    expect(screen.getByRole('table', { name: 'If risks happen' })).toBeInTheDocument();
    // The note says it
    expect(screen.queryByText(/not rated/)).not.toBeInTheDocument();
  });

  it('follows the unit', () => {
    renderRange({ unit: 'md' });

    expect(rows()[0]).toBe('If risks happen | Extra MD | Without warranty | With warranty');
    expect(rows()[2]).toBe('On average | +50.6 | 366.7 | 429.9');
  });

  it('says that no risk counts instead of showing 0', () => {
    renderRange({ range: { ...testProject, cases: [] } });

    expect(screen.getByText('No risk counts yet. Rate your risks to see the range.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Risks' })).toHaveAttribute('href', '/projects/p1/risks');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('If risks happen')).toBeInTheDocument();
  });

  it('explains itself, also while its numbers are not known', async () => {
    const onRetry = vi.fn();
    renderRange({ range: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole('button', { name: 'About If risks happen' }));
    const note = await screen.findByRole('dialog', { name: 'About If risks happen' });
    expect(within(note).getByText('sum of all impacts')).toBeInTheDocument();
  });
});
