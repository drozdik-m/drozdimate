import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NewBoundaryRow } from './NewBoundaryRow';

function renderNew(count = 0) {
  const handlers = { onAdd: vi.fn(), onClose: vi.fn(), onDraftChange: vi.fn() };
  render(
    <>
      <NewBoundaryRow type="assumption" count={count} {...handlers} />
      <button type="button">Elsewhere</button>
    </>,
  );
  return handlers;
}

const input = () => screen.getByRole('textbox', { name: 'New assumption' });

describe('NewBoundaryRow', () => {
  it('adds with Enter and continues with an empty input', async () => {
    const { onAdd, onClose } = renderNew();
    expect(input()).toHaveFocus();

    await userEvent.keyboard('One{Enter} Two {Enter}');

    expect(onAdd.mock.calls).toEqual([[['One'], []], [['Two'], []]]);
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', '{Escape}'])('closes on %s in an empty input', async (keys) => {
    const { onAdd, onClose } = renderNew();
    await userEvent.keyboard(keys);

    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose.mock.calls).toEqual([[true]]);
  });

  it('adds the text when focus moves away', async () => {
    const { onAdd, onClose } = renderNew();
    await userEvent.keyboard('One');
    await userEvent.click(screen.getByRole('button'));

    expect(onAdd.mock.calls).toEqual([[['One'], []]]);
    expect(onClose.mock.calls).toEqual([[false]]);
  });

  it('keeps a text that is too long and says by how much', async () => {
    const { onAdd } = renderNew();
    await userEvent.paste('n'.repeat(501));
    await userEvent.keyboard('{Enter}');

    expect(input()).toHaveAccessibleDescription('1 character too long. A boundary can have at most 500.');
    expect(input()).toHaveValue('n'.repeat(501));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('adds one boundary per pasted line, without list marks, and stays open', async () => {
    const { onAdd, onClose } = renderNew();
    await userEvent.paste('1. One\n\n2. Two\r\n3. Three\n');

    expect(onAdd.mock.calls).toEqual([[['One', 'Two', 'Three'], []]]);
    expect(input()).toHaveFocus();
    expect(input()).toHaveValue('');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('passes pasted lines that are too long on their own', async () => {
    const { onAdd } = renderNew();
    const long = 'n'.repeat(501);
    await userEvent.paste(`One\n${long}\nTwo`);

    expect(onAdd.mock.calls).toEqual([[['One', 'Two'], [long]]]);
  });

  it.each([
    ['One\n', 'One'],
    ['- \n- One', 'One'],
  ])('puts a single pasted line %j into the input', async (pasted, text) => {
    const { onAdd } = renderNew();
    await userEvent.paste(pasted);

    expect(input()).toHaveValue(text);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it.each([
    [499, 'A project can have at most 500 boundaries. You can still add 1.'],
    [500, 'A project can have at most 500 boundaries.'],
  ])('adds nothing from a list that does not fit beside %i boundaries', async (count, message) => {
    const { onAdd } = renderNew(count);
    await userEvent.paste('One\nTwo');

    expect(input()).toHaveAccessibleDescription(message);
    expect(onAdd).not.toHaveBeenCalled();
  });
});
