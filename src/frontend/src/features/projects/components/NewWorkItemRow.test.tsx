import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NewWorkItemRow } from './NewWorkItemRow';

function renderNew() {
  const handlers = { onAdd: vi.fn(), onClose: vi.fn(), onDraftChange: vi.fn() };
  render(
    <>
      <NewWorkItemRow level={1} placeName="Analysis" {...handlers} />
      <button type="button">Elsewhere</button>
    </>,
  );
  return handlers;
}

const input = () => screen.getByRole('textbox', { name: 'New work item in Analysis' });

describe('NewWorkItemRow', () => {
  it('adds with Enter and continues with an empty input', async () => {
    const { onAdd, onClose } = renderNew();
    expect(input()).toHaveFocus();

    await userEvent.keyboard('One{Enter} Two {Enter}');

    expect(onAdd.mock.calls).toEqual([['One'], ['Two']]);
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', '{Escape}', '  {Enter}'])('closes without adding on %s in an empty input', async (keys) => {
    const { onAdd, onClose } = renderNew();
    await userEvent.keyboard(keys);

    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose.mock.calls).toEqual([[true]]);
  });

  it('discards the text on Escape', async () => {
    const { onAdd, onClose, onDraftChange } = renderNew();
    await userEvent.keyboard('One{Escape}');

    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(true);
    expect(onDraftChange).toHaveBeenLastCalledWith(undefined);
  });

  it('adds the text when focus moves away', async () => {
    const { onAdd, onClose } = renderNew();
    await userEvent.keyboard('One');
    await userEvent.click(screen.getByRole('button'));

    expect(onAdd.mock.calls).toEqual([['One']]);
    expect(onClose.mock.calls).toEqual([[false]]);
  });

  it('keeps a name that is too long and says by how much', async () => {
    const { onAdd, onClose } = renderNew();
    await userEvent.paste('n'.repeat(201));
    await userEvent.click(screen.getByRole('button'));

    expect(input()).toHaveAccessibleDescription(/This one is 1 too long/);
    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
