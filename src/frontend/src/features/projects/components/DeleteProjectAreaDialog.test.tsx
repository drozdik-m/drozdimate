import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteProjectAreaDialog, type DeleteProjectAreaDialogProps } from './DeleteProjectAreaDialog';

type HarnessProps = Partial<Omit<DeleteProjectAreaDialogProps, 'open' | 'onOpenChange'>>;

// Owns `open` as the areas page will
function Harness({ areaName = 'Design', onConfirm = vi.fn(), ...props }: HarnessProps) {
  const [open, setOpen] = useState(true);
  return <DeleteProjectAreaDialog {...props} areaName={areaName} open={open} onOpenChange={setOpen} onConfirm={onConfirm} />;
}

const expectClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

describe('DeleteProjectAreaDialog', () => {
  it('names the area', async () => {
    render(<Harness />);

    expect(await screen.findByRole('alertdialog', { name: 'Delete the area "Design"?' })).toBeInTheDocument();
    expect(screen.queryByText(/unsaved changes/)).not.toBeInTheDocument();
  });

  it('says that unsaved changes will be lost', async () => {
    render(<Harness hasUnsavedChanges />);

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The unsaved changes in this row will be lost.');
  });

  it.each([
    ['Cancel', (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('closes with %s without confirming', async (_, close) => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    await screen.findByRole('alertdialog');

    await close(user);

    await expectClosed();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms once', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);

    await user.click(await screen.findByRole('button', { name: 'Delete area' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cannot be dismissed or confirmed again while the request runs', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} pending />);
    await screen.findByRole('alertdialog');

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Delete area' }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete area' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error and stays open', async () => {
    render(<Harness error="The area could not be deleted. Try again." />);

    expect(await screen.findByRole('alert')).toHaveTextContent('The area could not be deleted. Try again.');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
