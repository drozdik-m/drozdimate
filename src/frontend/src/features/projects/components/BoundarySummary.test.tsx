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
  description: '',
  hasOutdatedSource: false,
  ...values,
});

const items = [
  boundary('constraint', 'EU hosting'),
  boundary('exclusion', 'No app', { id: 'e1', description: 'Phones use the website.', hasOutdatedSource: true }),
  boundary('exclusion', 'No old data', { id: undefined }),
  boundary('assumption', 'One currency'),
];

const renderBoundaries = (boundaries: BoundarySummaryProps['boundaries'] = { state: 'loaded', items }) =>
  render(<BoundarySummary projectId="p1" boundaries={boundaries} />, { wrapper: MemoryRouter });

describe('BoundarySummary', () => {
  it('shows all exclusions, whose text is the link', () => {
    renderBoundaries();

    expect(screen.getByRole('heading', { name: 'Exclusions (2)' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['No app Outdated source', 'No old data']);
    expect(screen.getByRole('link', { name: 'No app' })).toHaveAttribute('href', '/projects/p1/boundaries#boundary-e1');
    expect(screen.queryByRole('link', { name: 'No old data' })).not.toBeInTheDocument();
  });

  it('opens a description', async () => {
    renderBoundaries();
    await userEvent.click(screen.getByRole('button', { name: 'Description of No app' }));

    expect(await screen.findByRole('dialog', { name: 'Description of No app' })).toHaveTextContent('Phones use the website.');
  });

  it('unfolds assumptions and constraints', async () => {
    renderBoundaries();
    const toggle = screen.getByRole('button', { name: 'Assumptions (1)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(toggle);
    expect(screen.getByRole('link', { name: 'One currency' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Constraints (1)' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('says that a group is empty', async () => {
    const { container } = renderBoundaries({ state: 'loaded', items: [] });
    expect(screen.getByText('No exclusions yet. Write down what the price does not include.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Assumptions (0)' }));
    expect(within(container).getByText('No assumptions yet.')).toBeVisible();
  });

  it('tries again after a failure', async () => {
    const onRetry = vi.fn();
    renderBoundaries({ state: 'failed', onRetry, retrying: false });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
