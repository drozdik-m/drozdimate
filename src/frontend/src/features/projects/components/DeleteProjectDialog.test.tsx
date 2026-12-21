import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DeleteProjectDialog, type DeleteProjectDialogProps } from './DeleteProjectDialog';

type HarnessProps = Partial<Omit<DeleteProjectDialogProps, 'open' | 'onOpenChange'>>;

// Owns `open` as DeleteProjectArea will, with a button to open the dialog again
function Harness({ projectName = 'Garden plan', onConfirm = vi.fn(), ...props }: HarnessProps) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <DeleteProjectDialog {...props} projectName={projectName} open={open} onOpenChange={setOpen} onConfirm={onConfirm} />
    </>
  );
}

async function goToStepTwo(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Continue' }));
  return screen.getByRole('textbox', { name: 'Type the project name to confirm' });
}

const expectClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

describe('DeleteProjectDialog', () => {
  it('names the project and warns at step 1', async () => {
    render(<Harness />);

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Garden plan?' });
    expect(dialog).toHaveTextContent('permanently deletes the project for every member');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it.each([
    ['Cancel', async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('closes at step 1 with %s without confirming', async (_, close) => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    await screen.findByRole('alertdialog');

    await close(user);

    await expectClosed();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it.each([
    ['Cancel', async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('closes at step 2 with %s, and opens again at step 1', async (_, close) => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const input = await goToStepTwo(user);
    await user.type(input, 'Garden plan');

    await close(user);
    await expectClosed();
    await user.click(screen.getByRole('button', { name: 'Open' }));

    expect(await screen.findByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('moves focus to the name box at step 2', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = await goToStepTwo(user);

    await waitFor(() => expect(input).toHaveFocus());
  });

  it.each(['garden plan', 'Garden plan ', ' Garden plan', 'Garden  plan', 'Garden'])(
    'keeps Delete project disabled for %j',
    async (typed) => {
      const user = userEvent.setup();
      render(<Harness />);
      const input = await goToStepTwo(user);

      await user.type(input, typed);

      expect(screen.getByRole('button', { name: 'Delete project' })).toBeDisabled();
    },
  );

  it('enables Delete project for the exact name and confirms once', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const input = await goToStepTwo(user);

    await user.type(input, 'Garden plan');
    const remove = screen.getByRole('button', { name: 'Delete project' });
    expect(remove).toBeEnabled();
    await user.click(remove);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('confirms with Enter in the name box', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);
    const input = await goToStepTwo(user);

    await user.type(input, 'Garden plan{Enter}');

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cannot be dismissed or confirmed again while the request runs', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const { rerender } = render(<Harness onConfirm={onConfirm} />);
    const input = await goToStepTwo(user);
    await user.type(input, 'Garden plan');

    rerender(<Harness onConfirm={onConfirm} pending />);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Delete project' }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete project' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error and stays open', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness />);
    await goToStepTwo(user);

    rerender(<Harness error="The project could not be deleted. Try again." />);

    expect(screen.getByRole('alert')).toHaveTextContent('The project could not be deleted. Try again.');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
