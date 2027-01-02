import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import type { SummaryBoundary } from '../summary/projectSummary';
import { BoundarySummary, type BoundarySummaryProps } from './BoundarySummary';

const boundary = (type: SummaryBoundary['type'], text: string, values: Partial<SummaryBoundary> = {}): SummaryBoundary => ({
  key: text,
  id: text,
  type,
  text,
  hasOutdatedSource: false,
  ...values,
});

const items = [
  boundary('constraint', 'EU hosting'),
  boundary('exclusion', 'No app', { id: 'e1', hasOutdatedSource: true }),
  boundary('exclusion', 'No old data', { id: undefined }),
  boundary('assumption', 'One currency'),
];

const renderBoundaries = (boundaries: BoundarySummaryProps['boundaries'] = { state: 'loaded', items }, leftOut?: BoundarySummaryProps['leftOut']) =>
  render(<BoundarySummary projectId="p1" boundaries={boundaries} leftOut={leftOut} />, { wrapper: MemoryRouter });

describe('BoundarySummary', () => {
  it('unfolds only the exclusions at first, whose text is the link', () => {
    renderBoundaries();

    const groups = screen.getAllByRole('heading', { level: 4 }).map((heading) => within(heading).getByRole('button'));
    expect(groups.map((group) => [group.textContent, group.getAttribute('aria-expanded')])).toEqual([
      ['Exclusions 2', 'true'],
      ['Assumptions 1', 'false'],
      ['Constraints 1', 'false'],
    ]);
    expect(screen.getByText('What we will not do.')).toBeVisible();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['No appOutdated source', 'No old data']);
    expect(screen.getByRole('link', { name: 'No app' })).toHaveAttribute('href', '/projects/p1/boundaries#boundary-e1');
    expect(screen.queryByRole('link', { name: 'No old data' })).not.toBeInTheDocument();
  });

  it('unfolds and folds each group on its own', async () => {
    renderBoundaries();
    const toggle = screen.getByRole('button', { name: 'Assumptions 1' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(toggle);
    expect(screen.getByRole('link', { name: 'One currency' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Constraints 1' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('What we believe but nobody has confirmed. The estimate relies on it.')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Exclusions 2' }));
    expect(screen.getByText('No app')).not.toBeVisible();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('says that a group is empty', async () => {
    const { container } = renderBoundaries({ state: 'loaded', items: [] });
    expect(screen.getByText('No exclusions yet. Write down what the price does not include.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Assumptions 0' }));
    expect(within(container).getByText('No assumptions yet.')).toBeVisible();
  });

  it('ends the exclusions with the modules that the variant leaves out', () => {
    renderBoundaries(undefined, { variantName: 'Basic', modules: [{ id: 'm1', text: 'Payments', color: 'teal' }] });

    expect(screen.getByRole('heading', { level: 5, name: 'Not in Basic' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Not in Basic' });
    expect(within(list).getByRole('link', { name: 'Payments' })).toHaveAttribute('href', '/projects/p1/variants');
    expect(screen.getByRole('button', { name: 'Exclusions 3' })).toBeInTheDocument();
    expect(screen.getAllByRole('list', { name: /^Not in/ })).toHaveLength(1);
  });

  it('does not ask for exclusions when there are only modules left out, and names no variant that contains all', () => {
    const { unmount } = renderBoundaries({ state: 'loaded', items: [] }, { variantName: 'Basic', modules: [{ id: 'm1', text: 'Payments', color: 'teal' }] });
    expect(screen.queryByText(/^No exclusions yet/)).not.toBeInTheDocument();
    unmount();

    renderBoundaries({ state: 'loaded', items: [] }, { variantName: 'Complete', modules: [] });
    expect(screen.getByText(/^No exclusions yet/)).toBeInTheDocument();
    expect(screen.queryByText('Not in Complete')).not.toBeInTheDocument();
  });

  it('tries again after a failure', async () => {
    const onRetry = vi.fn();
    renderBoundaries({ state: 'failed', onRetry, retrying: false });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
