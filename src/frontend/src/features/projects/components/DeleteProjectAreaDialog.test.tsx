import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteProjectAreaDialog, type DeleteProjectAreaDialogProps } from './DeleteProjectAreaDialog';

type HarnessProps = Partial<Omit<DeleteProjectAreaDialogProps, 'open' | 'onOpenChange'>>;

// Owns `open` as the areas page will
function Harness({ areaName = 'Design', onConfirm = vi.fn(), ...props }: HarnessProps) {
  const workItemCount = 'workItemCount' in props ? props.workItemCount : 0;
  const linkedRiskCount = 'linkedRiskCount' in props ? props.linkedRiskCount : 0;
  const [open, setOpen] = useState(true);
  return (
    <DeleteProjectAreaDialog
      {...props}
      workItemCount={workItemCount}
      linkedRiskCount={linkedRiskCount}
      areaName={areaName}
      open={open}
      onOpenChange={setOpen}
      onConfirm={onConfirm}
    />
  );
}

const expectClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

describe('DeleteProjectAreaDialog', () => {
  it('names the area', async () => {
    render(<Harness />);

    expect(await screen.findByRole('alertdialog', { name: 'Delete the area “Design”?' })).toBeInTheDocument();
    expect(screen.queryByText(/unsaved changes/)).not.toBeInTheDocument();
  });

  it('says how many work items go with it', async () => {
    const { rerender } = render(<Harness workItemCount={12} />);
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The 12 work items in it are deleted too. It cannot be undone.');

    rerender(<Harness workItemCount={1} />);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('The work item in it is deleted too.');

    rerender(<Harness workItemCount={0} />);
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('work item');
  });

  it('cannot be confirmed before the number of work items is known', async () => {
    const onConfirm = vi.fn();
    render(<Harness workItemCount={undefined} onConfirm={onConfirm} />);

    expect(await screen.findByText('Counting the work items…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete area' })).toBeDisabled();
  });

  it('says how many risks lose their link, and nothing without any', async () => {
    const { rerender } = render(<Harness linkedRiskCount={2} />);
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('2 risks will lose their link to a work item. It cannot be undone.');

    rerender(<Harness linkedRiskCount={1} />);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('1 risk will lose its link to a work item.');

    rerender(<Harness linkedRiskCount={0} />);
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('risk');
  });

  it('cannot be confirmed before the linked risks are known', async () => {
    const { rerender } = render(<Harness linkedRiskCount={undefined} />);
    expect(await screen.findByText('Looking for linked risks…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete area' })).toBeDisabled();

    const onRetryRisks = vi.fn();
    rerender(<Harness linkedRiskCount={undefined} onRetryRisks={onRetryRisks} />);
    expect(screen.getByRole('button', { name: 'Delete area' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetryRisks).toHaveBeenCalledOnce();
  });

  it('shows the new number after the area grew', async () => {
    render(<Harness workItemCount={14} hasGrown />);

    expect(await screen.findByRole('alert')).toHaveTextContent('There are now 14. Nothing was deleted.');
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
