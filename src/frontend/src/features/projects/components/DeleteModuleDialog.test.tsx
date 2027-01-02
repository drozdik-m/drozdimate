import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteModuleDialog, type DeleteModuleDialogProps } from './DeleteModuleDialog';

const all = { workItemCount: 5, riskCount: 1, boundaryCount: 1 };

// Owns `open` as the page does
function Harness(props: Partial<Omit<DeleteModuleDialogProps, 'open' | 'onOpenChange'>>) {
  const [open, setOpen] = useState(true);
  return <DeleteModuleDialog moduleName="Online payments" entries={all} onConfirm={vi.fn()} {...props} open={open} onOpenChange={setOpen} />;
}

const text = () => screen.getByRole('alertdialog').textContent;
const deleteButton = () => screen.getByRole('button', { name: 'Delete module' });

describe('DeleteModuleDialog', () => {
  it('names the module and says what its entries lose', async () => {
    render(<Harness />);

    expect(await screen.findByRole('alertdialog', { name: 'Delete “Online payments”?' })).toBeInTheDocument();
    expect(text()).toContain(
      '5 work items, 1 risk and 1 boundary will lose this module. They stay. Those without another module will count in every variant. This cannot be undone.',
    );
  });

  it('speaks of one entry in the singular, and of none not at all', () => {
    const { rerender } = render(<Harness entries={{ workItemCount: 0, riskCount: 1, boundaryCount: 0 }} />);
    expect(text()).toContain('1 risk will lose this module. It stays. Without another module, it will count in every variant. This cannot be undone.');

    rerender(<Harness entries={{ workItemCount: 0, riskCount: 0, boundaryCount: 0 }} />);
    expect(text()).not.toContain('lose');
    expect(text()).toContain('This cannot be undone.');
  });

  it('cannot be confirmed before the entries are known', async () => {
    const onRetryEntries = vi.fn();
    const { rerender } = render(<Harness entries={undefined} />);
    expect(screen.getByText('Looking for entries with this module…')).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();

    rerender(<Harness entries={undefined} onRetryEntries={onRetryEntries} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetryEntries).toHaveBeenCalledOnce();
    expect(deleteButton()).toBeDisabled();
  });

  it('shows that there are more entries now', () => {
    render(<Harness hasGrown />);

    expect(screen.getByRole('alert')).toHaveTextContent('Someone assigned more entries to this module meanwhile.');
  });

  it('confirms once, and closes without confirming', async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);

    await userEvent.click(deleteButton());
    expect(onConfirm).toHaveBeenCalledOnce();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('cannot be dismissed while the request runs, and shows why it failed', async () => {
    const { rerender } = render(<Harness pending />);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    rerender(<Harness error="The module could not be deleted. Try again." />);
    expect(screen.getByRole('alert')).toHaveTextContent('The module could not be deleted. Try again.');
  });
});
