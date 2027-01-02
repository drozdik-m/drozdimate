import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SortableTree } from '@/components/ui/SortableTree';
import type { WorkItem } from '../api';
import type { WorkItemStatus } from '../workItems/pendingWorkItems';
import { WorkItemRow, type WorkItemRowActions, type WorkItemRowProps } from './WorkItemRow';

const login: WorkItem = {
  id: 'login',
  areaId: 'area',
  parentWorkItemId: null,
  name: 'Login',
  description: '',
  version: 'v1',
  estimate: null,
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
};
const sums = { leafCount: 2, missingCount: 0, optimistic: 3, mostLikely: 5, pessimistic: 11, expected: 5.7 };
const stored: WorkItemStatus = { isNew: false, isSaving: false, isDuplicating: false, isGone: false };

function renderRow({ status, ...props }: Omit<Partial<WorkItemRowProps>, 'actions' | 'status'> & { status?: Partial<WorkItemStatus> } = {}) {
  const names = [
    'onToggle', 'onRename', 'onNameEmpty', 'onNameDraft', 'onNameEditing', 'onAddChild', 'onDescribe', 'onDuplicate', 'onDelete',
    'onRetry', 'onDiscard', 'onLoadLatest', 'onSaveAsNew',
    'onEstimateOpen', 'onEstimateClose', 'onEstimate', 'onEstimateDraft', 'onEstimateDrop', 'onModule',
  ] as const;
  const actions = Object.fromEntries(names.map((name) => [name, vi.fn()])) as unknown as Record<keyof WorkItemRowActions, ReturnType<typeof vi.fn<(...args: unknown[]) => void>>>;
  render(
    <SortableTree.Root groups={[]} maxDepth={8} onMove={vi.fn()} semantics="table">
      <div role="table">
        <WorkItemRow
          item={login}
          level={1}
          isBranch={false}
          collapsed={false}
          hiddenCount={0}
          status={{ ...stored, ...status }}
          actions={actions}
          {...props}
        />
      </div>
    </SortableTree.Root>,
  );
  return actions;
}

// jsdom knows no container queries, so the buttons of wide lists count as hidden
const button = (name: string) => screen.getByRole('button', { name, hidden: true });

describe('WorkItemRow', () => {
  it('names the item in every action and tells its level', async () => {
    const actions = renderRow({ level: 3 });
    expect(screen.getByText('Level 3, item')).toBeInTheDocument();
    expect(button('Move Login')).toBeInTheDocument();

    await userEvent.click(button('Add child to Login'));
    await userEvent.click(button('Description of Login'));
    await userEvent.click(button('Duplicate Login'));
    await userEvent.click(button('Delete Login'));

    for (const action of [actions.onAddChild, actions.onDescribe, actions.onDuplicate, actions.onDelete]) {
      expect(action.mock.calls).toEqual([['login']]);
    }
  });

  it('has a place for the module only in a project with modules', async () => {
    const actions = renderRow();
    expect(screen.queryByRole('button', { name: /^Module of/, hidden: true })).not.toBeInTheDocument();
    await userEvent.click(button('Actions for Login'));
    expect(await screen.findByRole('menuitem', { name: 'Duplicate' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Module' })).not.toBeInTheDocument();
    expect(actions.onModule).not.toHaveBeenCalled();
  });

  it('opens the choice of the module beside the pressed button', async () => {
    const actions = renderRow({ module: { name: 'Sign-in', color: 'violet' } });
    const chip = button('Module of Login: Sign-in');
    await userEvent.click(chip);
    expect(actions.onModule).toHaveBeenLastCalledWith('login', chip);

    const menu = button('Actions for Login');
    await userEvent.click(menu);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Module' }));
    expect(actions.onModule).toHaveBeenLastCalledWith('login', menu);
  });

  it('renames with the version the person started from', async () => {
    const actions = renderRow();
    await userEvent.click(button('Edit Login'));
    await userEvent.keyboard('Sign in{Enter}');

    expect(actions.onRename).toHaveBeenCalledWith('login', 'Sign in', 'v1');
  });

  it('says how much a name is too long and keeps it', async () => {
    const actions = renderRow();
    await userEvent.click(button('Edit Login'));
    await userEvent.paste('n'.repeat(203));
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(/This one is 3 too long/);
    expect(actions.onRename).not.toHaveBeenCalled();
  });

  it('expands and collapses a branch, and says how many items it hides', async () => {
    const actions = renderRow({ isBranch: true, collapsed: true, hiddenCount: 7 });

    expect(screen.getByText('Level 1, branch')).toBeInTheDocument();
    expect(screen.getByText('7 items hidden')).toBeInTheDocument();
    expect(button('Items under Login')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button('Items under Login'));
    expect(actions.onToggle).toHaveBeenCalledWith('login');
  });

  it('shows the information icon only with a description', () => {
    renderRow();
    expect(screen.queryByRole('button', { name: 'Show the description of Login' })).not.toBeInTheDocument();
  });

  it('allows only the name of an item that is not stored yet', async () => {
    const actions = renderRow({ status: { isNew: true, isSaving: true } });

    for (const name of ['Add child to Login', 'Description of Login', 'Duplicate Login', 'Delete Login', 'Move Login', 'Actions for Login']) {
      expect(button(name)).toHaveAttribute('aria-disabled', 'true');
    }
    await userEvent.click(button('Delete Login'));
    expect(actions.onDelete).not.toHaveBeenCalled();
    expect(button('Edit Login')).toBeEnabled();
  });

  it('says why "Add child" is unavailable on the deepest level', async () => {
    const actions = renderRow({ level: 8 });
    await userEvent.click(button('Add child to Login'));
    expect(actions.onAddChild).not.toHaveBeenCalled();

    await userEvent.click(button('Actions for Login'));
    expect(await screen.findByRole('menuitem', { name: /Add child/ })).toHaveTextContent('at most 8 levels');
  });

  it.each([
    ['unknown', ['Retry the name Login', 'Discard the name Login'], ['onRetry', 'onDiscard']],
    ['changed', ['Load latest the name Login'], ['onLoadLatest']],
  ] as const)('offers what helps after a failure: %s', async (reason, names, called) => {
    const actions = renderRow({ status: { nameFailure: { reason, message: 'The reason.' } } });
    expect(screen.getByText(/The reason\./)).toHaveTextContent('Not saved.');

    for (const [index, name] of names.entries()) {
      await userEvent.click(button(name));
      expect(actions[called[index]]).toHaveBeenCalledWith('login', 'name');
    }
  });

  it('keeps the text of an item someone else deleted, to save it as a new one', async () => {
    const failure = { reason: 'missing', message: 'This item was deleted by someone else.' } as const;
    const actions = renderRow({ item: { ...login, description: 'Two fields' }, status: { isGone: true, descriptionFailure: failure } });

    expect(screen.getByText(/deleted by someone else/)).toBeInTheDocument();
    expect(screen.getByText('Two fields')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Login', hidden: true })).not.toBeInTheDocument();
    await userEvent.click(button('Save as new item'));
    expect(actions.onSaveAsNew).toHaveBeenCalledWith('login');
  });

  it('only offers to discard when the area is gone too', () => {
    renderRow({ areaGone: true, status: { isGone: true, nameFailure: { reason: 'missing', message: 'Gone.' } } });

    expect(screen.queryByRole('button', { name: 'Save as new item' })).not.toBeInTheDocument();
    expect(button('Discard Login')).toBeInTheDocument();
  });

  it('runs the actions from the menu of narrow screens', async () => {
    const actions = renderRow();
    await userEvent.click(button('Actions for Login'));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((entry) => entry.textContent)).toEqual(['Add child', 'Description', 'Duplicate', 'Delete']);

    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Delete' }));
    expect(actions.onDelete).toHaveBeenCalledWith('login');
  });

  it('offers "Estimate" in the menu of a leaf, not of a branch', async () => {
    const actions = renderRow({ estimates: true });
    await userEvent.click(button('Actions for Login'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Estimate' }));
    expect(actions.onEstimateOpen).toHaveBeenCalledWith('login', 'optimistic');
  });

  it('has no "Estimate" in the menu of a branch', async () => {
    renderRow({ estimates: true, isBranch: true, sums });
    await userEvent.click(button('Actions for Login'));
    expect(within(await screen.findByRole('menu')).queryByRole('menuitem', { name: 'Estimate' })).not.toBeInTheDocument();
  });

  it('is a table row with the item, its numbers and its actions', () => {
    renderRow({ estimates: true, item: { ...login, estimate: { optimistic: 1, mostLikely: 2, pessimistic: 6 } } });
    const row = screen.getByRole('row');
    expect(within(row).getByRole('rowheader')).toHaveTextContent('Login');
    expect(within(row).getAllByRole('cell', { hidden: true })).toHaveLength(5);
  });

  it('offers what helps after a failed estimate, and shows the numbers', async () => {
    const typedEstimate = { optimistic: '1', mostLikely: '2', pessimistic: '6' };
    const actions = renderRow({ estimates: true, status: { typedEstimate, estimateFailure: { reason: 'refused', message: 'The reason.' } } });
    expect(screen.getByText(/The reason\./)).toHaveTextContent('Not saved.');
    expect(button('Pessimistic of Login: 6 man-hours')).toHaveAttribute('data-invalid', 'true');

    await userEvent.click(button('Retry the estimate of Login'));
    await userEvent.click(button('Discard the estimate of Login'));
    expect(actions.onRetry).toHaveBeenCalledWith('login', 'estimate');
    expect(actions.onDiscard).toHaveBeenCalledWith('login', 'estimate');
  });

  it('shows numbers typed for a leaf that became a branch as text, only to discard them', () => {
    const typedEstimate = { optimistic: '1', mostLikely: '2', pessimistic: '' };
    renderRow({ estimates: true, isBranch: true, sums, status: { typedEstimate, estimateFailure: { reason: 'refused', message: 'It has children now.' } } });

    expect(screen.getByText('Your numbers: 1 / 2 / – (optimistic / most likely / pessimistic)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry the estimate of Login' })).not.toBeInTheDocument();
    expect(button('Discard the estimate of Login')).toBeInTheDocument();
  });

  it('keeps the numbers of an item someone else deleted', async () => {
    const typedEstimate = { optimistic: '1', mostLikely: '2', pessimistic: '6' };
    const actions = renderRow({
      estimates: true,
      status: { isGone: true, typedEstimate, estimateFailure: { reason: 'missing', message: 'This item was deleted by someone else.' } },
    });

    expect(screen.getByText(/Your estimate was not saved/)).toBeInTheDocument();
    expect(screen.getByText(/Your numbers: 1 \/ 2 \/ 6/)).toBeInTheDocument();
    await userEvent.click(button('Discard Login'));
    expect(actions.onDiscard).toHaveBeenCalledWith('login', 'estimate');
  });
});
