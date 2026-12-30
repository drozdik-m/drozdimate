import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { plainSpaces } from '@/test/plainSpaces';
import { testProjectSummary } from '../summary/summarySamples';
import { WidestEstimates, type WidestEstimatesProps } from './WidestEstimates';

const nothing = { state: 'loaded', entries: [], checkedCount: 0, limit: null } as const;
const nine = { ...nothing, ...testProjectSummary.workItemsThatStandOut };

const renderList = (props: Partial<WidestEstimatesProps> = {}) =>
  render(<WidestEstimates projectId="p1" unit="mh" standouts={nine} {...props} />, { wrapper: MemoryRouter });

const names = () => screen.queryAllByRole('rowheader').map((header) => within(header).getByRole('link').textContent);
const cellsOf = (name: RegExp) =>
  within(screen.getByRole('rowheader', { name }).parentElement as HTMLElement)
    .getAllByRole('cell')
    .map(({ textContent }) => plainSpaces(textContent));

describe('WidestEstimates', () => {
  it('shows the range, the expected effort, the gap and its share, each with its label for a block', () => {
    renderList();

    expect(cellsOf(/^Receive invoices/)).toEqual(['Min to max MH 32 to 144', 'Expected MH 66.7', 'Gap MH 112', 'Of the project 4.4 %']);
    expect(screen.getByRole('table', { name: 'Widest estimates' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader', { hidden: true }).map(({ textContent }) => textContent)).toEqual([
      'Work item',
      'Min to max MH',
      'Expected MH',
      'Gap MH',
      'Of the project',
    ]);
  });

  it('names the place of a work item and leads to it', () => {
    renderList();

    expect(screen.getByRole('rowheader', { name: 'Receive invoices Integrations › Billing system' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Receive invoices' })).toHaveAttribute('href', `/projects/p1/work-items#item-${nine.entries[3].id}`);
  });

  it('says what to do and how to read the bar', () => {
    renderList();

    expect(
      screen.getByText('Split these work items, or ask the client about them.'),
    ).toBeInTheDocument();
  });

  it('gives all bars one scale from 0, also those that are not shown yet', async () => {
    const { container } = renderList({ standouts: { ...nine, entries: [...nine.entries.slice(1), nine.entries[0]] } });
    const bars = () =>
      Array.from(container.querySelectorAll<HTMLElement>('[style]'), ({ style }) =>
        ['--min', '--expected', '--max'].map((name) => Math.round(parseFloat(style.getPropertyValue(name)))),
      );

    // The largest number is the 360 MH of Bug fixing, which is the last one here
    const first = bars();
    expect(first).toHaveLength(5);
    expect(first[0]).toEqual([11, 24, 44]);

    await userEvent.click(screen.getByRole('button', { name: 'Show all 9' }));
    expect(bars().slice(0, 5)).toEqual(first);
    expect(bars()[8]).toEqual([22, 50, 100]);
  });

  it('shows five entries first, then all with the same button, which keeps the focus', async () => {
    renderList();
    expect(names()).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Show all 9' })).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(screen.getByRole('button', { name: 'Show all 9' }));
    expect(names()).toHaveLength(9);
    expect(screen.getByRole('button', { name: 'Show the first 5' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Show the first 5' })).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard('{Enter}');
    expect(names()).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Show all 9' })).toHaveFocus();
  });

  it('shows man-days', () => {
    renderList({ unit: 'md' });

    expect(cellsOf(/^Receive invoices/)).toEqual(['Min to max MD 4 to 18', 'Expected MD 8.3', 'Gap MD 14', 'Of the project 4.4 %']);
  });

  it('has no link to an entry that is not stored yet, and no button for one entry', () => {
    renderList({ standouts: { ...nine, entries: [{ ...nine.entries[0], id: undefined }] } });

    expect(screen.getByRole('rowheader', { name: /^Bug fixing/ })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says only that nothing stands out', () => {
    renderList({ standouts: nothing });

    expect(screen.getByText('Nothing stands out.')).toBeInTheDocument();
    expect(screen.queryByText(/Split these/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says that it is loading, or that it failed', async () => {
    const onRetry = vi.fn();
    const { unmount } = renderList({ standouts: { state: 'loading' } });
    expect(screen.getByText('Checking the work items…')).toBeInTheDocument();
    unmount();

    renderList({ standouts: { state: 'failed', onRetry, retrying: false } });
    expect(screen.getByText('The work items could not be checked.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
