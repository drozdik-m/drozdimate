import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { testProjectSummary } from '../summary/summarySamples';
import { StandoutList, type StandoutListProps } from './StandoutList';

const nothing = { state: 'loaded', entries: [], checkedCount: 0, limit: null } as const;
const workItems = { ...nothing, ...testProjectSummary.workItemsThatStandOut };
const risks = { ...nothing, ...testProjectSummary.risksThatStandOut };

const renderList = (props: Pick<StandoutListProps, 'kind' | 'standouts'>) =>
  render(<StandoutList {...({ projectId: 'p1', unit: 'mh', ...props } as StandoutListProps)} />, { wrapper: MemoryRouter });

const entries = () => screen.getAllByRole('listitem').map((entry) => entry.textContent?.replace(/\u00a0/g, ' '));

describe('StandoutList', () => {
  it('shows why a work item is listed, and where it is', () => {
    renderList({ kind: 'workItems', standouts: workItems });

    expect(entries()[3]).toBe('Receive invoicesIntegrations › Billing systemGap 112 MH, 4.4 % of the projectExpected 66.7 MH');
    expect(screen.getByRole('link', { name: 'Receive invoices' })).toHaveAttribute('href', `/projects/p1/work-items#item-${workItems.entries[3].id}`);
  });

  it('shows five entries first, then all with the same button, which keeps the focus', async () => {
    renderList({ kind: 'workItems', standouts: workItems });
    expect(entries()).toHaveLength(5);
    expect(screen.getByText('5 of 9')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Show all 9' }));
    expect(entries()).toHaveLength(9);
    expect(screen.getByRole('button', { name: 'Show the first 5' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    expect(entries()).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Show all 9' })).toHaveFocus();
  });

  it('shows the level, likelihood, impact and expected extra effort of a risk', () => {
    renderList({ kind: 'risks', standouts: risks });

    expect(entries()).toHaveLength(4);
    expect(entries()[2]).toContain('Medium riskExpected extra effort 48.0 MH, 1.9 % of the projectLikelihood Possible, 40 %Impact Moderate, 120.0 MH');
    expect(screen.getByRole('link', { name: risks.entries[2].text })).toHaveAttribute('href', `/projects/p1/risks#risk-${risks.entries[2].id}`);
    expect(screen.queryByRole('button', { name: /^Show/ })).not.toBeInTheDocument();
  });

  it('has no link to an entry that is not stored yet', () => {
    renderList({ kind: 'workItems', standouts: { ...workItems, entries: [{ ...workItems.entries[0], id: undefined }] } });

    expect(screen.getByText('Bug fixing')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bug fixing' })).not.toBeInTheDocument();
  });

  it('says that nothing stands out', () => {
    renderList({ kind: 'risks', standouts: nothing });

    expect(screen.getByText('Nothing stands out.')).toBeInTheDocument();
  });

  it('explains its rule, also after a failure', async () => {
    const onRetry = vi.fn();
    renderList({ kind: 'workItems', standouts: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole('button', { name: 'About the work items that could blow up' }));
    expect(await screen.findByRole('dialog', { name: 'About the work items that could blow up' })).toHaveTextContent('Nothing can stand out until');
  });
});
