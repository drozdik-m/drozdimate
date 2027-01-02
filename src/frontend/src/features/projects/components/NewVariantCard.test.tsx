import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NewVariantCard } from './NewVariantCard';
import { tenVariants } from './variantDemoData';

describe('NewVariantCard', () => {
  it('adds one name after the other until Escape', async () => {
    const onAdd = vi.fn();
    render(<NewVariantCard names={['Basic portal']} onAdd={onAdd} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add variant' }));

    await userEvent.keyboard('  Standard   portal {Enter}Full portal{Enter}{Escape}');

    expect(onAdd.mock.calls).toEqual([['Standard   portal'], ['Full portal']]);
    expect(screen.getByRole('button', { name: 'Add variant' })).toHaveFocus();
  });

  it('keeps a taken name typed and says why', async () => {
    const onAdd = vi.fn();
    render(<NewVariantCard names={['Basic portal']} onAdd={onAdd} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add variant' }));

    await userEvent.keyboard('BASIC PORTAL{Enter}');

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'New variant' })).toHaveValue('BASIC PORTAL');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('says what a variant is for while there is none, and when there is no room for more', () => {
    const { rerender } = render(<NewVariantCard names={[]} onAdd={vi.fn()} />);
    expect(screen.getByText('Add a variant to choose which modules it contains.')).toBeInTheDocument();

    rerender(<NewVariantCard names={tenVariants.map(({ name }) => name)} onAdd={vi.fn()} />);
    expect(screen.getByText('A project can have at most 10 variants.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
