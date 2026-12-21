import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/ui/Button';
import { AlertDialog } from './AlertDialog';

function Example() {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button variant="secondary">Discard draft</Button>} />
      <AlertDialog.Popup>
        <AlertDialog.Title>Discard the draft?</AlertDialog.Title>
        <AlertDialog.Description>The text you typed is lost.</AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>Keep editing</AlertDialog.Close>
          <AlertDialog.Close variant="primary">Discard</AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}

describe('AlertDialog', () => {
  it('opens a dialog named by its title and described by its text', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.click(screen.getByRole('button', { name: 'Discard draft' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Discard the draft?' });
    expect(dialog).toHaveAccessibleDescription('The text you typed is lost.');
  });

  it('keeps keyboard focus inside while open', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Discard draft' }));
    const dialog = await screen.findByRole('alertdialog');

    await user.tab();
    await user.tab();
    await user.tab();

    expect(dialog).toContainElement(document.activeElement as HTMLElement | null);
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Discard draft' });
    await user.click(trigger);
    await screen.findByRole('alertdialog');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('closes from a Close button', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Discard draft' }));

    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
