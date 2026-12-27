import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteProjectDocumentDialog, type DeleteProjectDocumentDialogProps } from './DeleteProjectDocumentDialog';

type HarnessProps = Partial<Omit<DeleteProjectDocumentDialogProps, 'open' | 'onOpenChange'>>;

// Owns `open` as the document's page does
function Harness({ documentName = 'Requirements v1', onConfirm = vi.fn(), ...props }: HarnessProps) {
  const [open, setOpen] = useState(true);
  return <DeleteProjectDocumentDialog {...props} documentName={documentName} open={open} onOpenChange={setOpen} onConfirm={onConfirm} />;
}

describe('DeleteProjectDocumentDialog', () => {
  it('names the document and says that it is deleted for everyone', async () => {
    render(<Harness />);

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete the document "Requirements v1"?' });
    expect(dialog).toHaveTextContent('The document is deleted permanently for every member of the project.');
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

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms once', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);

    await user.click(await screen.findByRole('button', { name: 'Delete document' }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('cannot be dismissed or confirmed again while the request runs', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} pending />);
    await screen.findByRole('alertdialog');

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Delete document' }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete document' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error and stays open', async () => {
    render(<Harness error="The document could not be deleted. Try again." />);

    expect(await screen.findByRole('alert')).toHaveTextContent('The document could not be deleted. Try again.');
  });
});
