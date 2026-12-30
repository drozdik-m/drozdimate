import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import type { SummaryTodo } from '../summary/todos';
import { TodoList, type TodoListProps } from './TodoList';

const all: SummaryTodo[] = [
  { kind: 'estimateWorkItems', count: 14, outOf: 100 },
  { kind: 'fillAreas', count: 2 },
  { kind: 'rateRisks', count: 2, outOf: 11 },
  { kind: 'completeShares', count: 90 },
  { kind: 'checkAreasFarOff', count: 1 },
  { kind: 'checkWorkItems', count: 9 },
  { kind: 'respondToRisks', count: 3 },
  { kind: 'addRisks', count: 0 },
  { kind: 'confirmAssumptions', count: 5 },
  { kind: 'checkOutdatedSources', count: 1 },
  { kind: 'addExclusions', count: 0 },
];

const renderList = (props: Partial<TodoListProps> = {}) =>
  render(<TodoList projectId="p1" todos={all} checks={{ state: 'loaded' }} {...props} />, { wrapper: MemoryRouter });

describe('TodoList', () => {
  it('has two groups, in which each to-do leads to its place', () => {
    renderList();
    const [incomplete, worthACheck] = screen.getAllByRole('list');

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['Numbers are incomplete', 'Worth a check']);
    const targets = (list: HTMLElement) => within(list).getAllByRole('link').map((link) => link.getAttribute('href')?.replace('/projects/p1/', ''));
    // The table of FR-012
    expect(targets(incomplete)).toEqual(['work-items', 'work-items', 'risks']);
    expect(targets(worthACheck)).toEqual(['areas', 'summary#estimation', 'summary#blow-up', 'risks', 'risks', 'boundaries', 'boundaries', 'boundaries']);
    expect(within(incomplete).getAllByRole('listitem')[0]).toHaveTextContent('14 of 100 work items have no estimate. Estimate them, or the price is too low.');
  });

  it('leaves out a group without to-dos', () => {
    renderList({ todos: [{ kind: 'addRisks', count: 0 }] });

    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Worth a check']);
  });

  it('says that nothing is left only when everything was checked', async () => {
    const onRetry = vi.fn();
    const { rerender } = renderList({ todos: [] });
    expect(screen.getByText('Nothing is left to do.')).toBeInTheDocument();

    rerender(<TodoList projectId="p1" todos={[]} checks={{ state: 'failed', onRetry, retrying: false }} />);
    expect(screen.queryByText('Nothing is left to do.')).not.toBeInTheDocument();
    expect(screen.getByText('Some checks could not be made, because a part of the project could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();

    rerender(<TodoList projectId="p1" todos={[]} checks={{ state: 'loading' }} />);
    expect(screen.queryByText('Nothing is left to do.')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Checking the project…');
  });
});
