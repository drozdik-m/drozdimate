import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NewRiskRow } from './NewRiskRow';

function renderNew(count = 0) {
  const handlers = { onAdd: vi.fn(), onDraftChange: vi.fn(), onClose: vi.fn() };
  render(<NewRiskRow count={count} {...handlers} />);
  return handlers;
}

describe('NewRiskRow', () => {
  it('shows how to say what a risk is', () => {
    renderNew();

    expect(screen.getByRole('textbox', { name: 'New risk' })).toHaveAttribute('placeholder', 'Because of …, … may happen, which means …');
  });

  it('adds with Enter and is ready for the next one', async () => {
    const { onAdd } = renderNew();
    await userEvent.type(screen.getByRole('textbox'), 'The bank may change{Enter}');

    expect(onAdd).toHaveBeenCalledExactlyOnceWith(['The bank may change'], []);
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('refuses a text that is too long', async () => {
    const { onAdd } = renderNew();
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('n'.repeat(512));
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('12 characters too long. A risk can have at most 500.');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('adds nothing when a pasted list does not fit', async () => {
    const { onAdd } = renderNew(498);
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('- One\n- Two\n- Three');

    expect(screen.getByRole('alert')).toHaveTextContent('A project can have at most 500 risks. You can still add 2.');
    expect(onAdd).not.toHaveBeenCalled();
  });
});
