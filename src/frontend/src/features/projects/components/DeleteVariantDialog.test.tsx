import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteVariantDialog, type DeleteVariantDialogProps } from './DeleteVariantDialog';

// Owns `open` as the page does
function Harness(props: Partial<Omit<DeleteVariantDialogProps, 'open' | 'onOpenChange'>>) {
  const [open, setOpen] = useState(true);
  return <DeleteVariantDialog variantName="Basic portal" onConfirm={vi.fn()} {...props} open={open} onOpenChange={setOpen} />;
}

describe('DeleteVariantDialog', () => {
  it('names the variant, says that no work is deleted, and confirms once', async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    expect(screen.getByRole('alertdialog', { name: 'Delete “Basic portal”?' })).toHaveTextContent('No work is deleted, only this choice of modules.');

    await userEvent.click(screen.getByRole('button', { name: 'Delete variant' }));
    expect(onConfirm).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('cannot be dismissed while the request runs, and shows why it failed', async () => {
    const { rerender } = render(<Harness pending />);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    rerender(<Harness error="The variant could not be deleted. Try again." />);
    expect(screen.getByRole('alert')).toHaveTextContent('The variant could not be deleted. Try again.');
  });
});
