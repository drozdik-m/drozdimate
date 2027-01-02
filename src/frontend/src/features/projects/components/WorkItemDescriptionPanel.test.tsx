import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { WorkItem } from '../api';
import { workItemDescriptionMaxLength } from '../limits';
import { WorkItemDescriptionPanel } from './WorkItemDescriptionPanel';

const form: WorkItem = {
  id: 'form',
  areaId: 'area',
  parentWorkItemId: null,
  name: 'Form',
  description: 'Two',
  version: 'v1',
  estimate: null,
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
};

function renderPanel() {
  const handlers = { onStore: vi.fn(), onClose: vi.fn(), onDraftChange: vi.fn() };
  const actions = { onRetry: vi.fn(), onDiscard: vi.fn(), onLoadLatest: vi.fn() };
  const panel = (item: WorkItem) => (
    <>
      <WorkItemDescriptionPanel item={item} level={1} actions={actions} {...handlers} />
      <button type="button">Elsewhere</button>
    </>
  );
  const { rerender } = render(panel(form));
  return { ...handlers, show: (item: WorkItem) => rerender(panel(item)) };
}

const box = () => screen.getByRole('textbox', { name: /Description/ });

describe('WorkItemDescriptionPanel', () => {
  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['the close button', () => userEvent.click(screen.getByRole('button', { name: 'Close the description of Form' }))],
  ])('stores the text once and closes with %s', async (_, close) => {
    const { onStore, onClose } = renderPanel();
    expect(box()).toHaveFocus();
    await userEvent.keyboard(' fields{Enter}and a button');

    await close();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onStore.mock.calls).toEqual([['Two fields\nand a button', 'v1']]);
  });

  it('stores when focus moves away and stays open', async () => {
    const { onStore, onClose } = renderPanel();
    await userEvent.keyboard(' fields');
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

    await waitFor(() => expect(onStore).toHaveBeenCalledWith('Two fields', 'v1'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stores nothing when nothing changed', async () => {
    const { onStore, onClose } = renderPanel();
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onStore).not.toHaveBeenCalled();
  });

  it('stays open while the text is over the limit', async () => {
    const { onStore, onClose, onDraftChange } = renderPanel();
    await userEvent.paste('d'.repeat(workItemDescriptionMaxLength));
    await userEvent.keyboard('{Escape}');

    expect(await screen.findByText(/cannot be longer than 5,000 characters/)).toBeInTheDocument();
    expect(onStore).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDraftChange).toHaveBeenLastCalledWith(expect.any(String), 'v1');
  });

  it('takes a newer text from outside only while nothing is typed', async () => {
    const { onStore, show } = renderPanel();
    show({ ...form, description: 'Theirs', version: 'v2' });
    await waitFor(() => expect(box()).toHaveValue('Theirs'));

    await userEvent.type(box(), ' and mine');
    show({ ...form, description: 'Theirs again', version: 'v3' });
    expect(box()).toHaveValue('Theirs and mine');

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(onStore).toHaveBeenCalledWith('Theirs and mine', 'v2'));
  });
});
