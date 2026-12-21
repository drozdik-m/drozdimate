import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { AlertDialog } from './AlertDialog';

// Every story starts closed, so the docs page shows them all; open one with its button.
// In a single story's canvas, the play function opens it.

const meta = {
  title: 'Components/AlertDialog',
  component: AlertDialog.Root,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof AlertDialog.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Default: Story = {
  render: (args) => (
    <AlertDialog.Root {...args}>
      <AlertDialog.Trigger render={<Button variant="secondary">Discard draft</Button>} />
      <AlertDialog.Popup>
        <AlertDialog.Title>Discard the draft?</AlertDialog.Title>
        <AlertDialog.Description>The text you typed since the last save is lost.</AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>Keep editing</AlertDialog.Close>
          <AlertDialog.Close variant="primary">Discard</AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Discard draft' }));
    const dialog = await body(canvasElement).findByRole('alertdialog', { name: 'Discard the draft?' });
    // The popup fades in, so it is transparent for its first frames
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

export const Danger: Story = {
  render: (args) => (
    <AlertDialog.Root {...args}>
      <AlertDialog.Trigger render={<Button variant="danger">Delete</Button>} />
      <AlertDialog.Popup tone="danger">
        <AlertDialog.Title>Delete Garden?</AlertDialog.Title>
        <AlertDialog.Description>
          This permanently deletes the project for every member. It cannot be undone.
        </AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>Cancel</AlertDialog.Close>
          <AlertDialog.Close variant="primary">Continue</AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Delete' }));
  },
};

export const WithForm: Story = {
  render: (args) => (
    <AlertDialog.Root {...args}>
      <AlertDialog.Trigger render={<Button>New project</Button>} />
      <AlertDialog.Popup>
        <AlertDialog.Title>New project</AlertDialog.Title>
        <form
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <TextField label="Name" name="name" required error="A project name cannot be empty." />
          <AlertDialog.Actions>
            <AlertDialog.Close>Cancel</AlertDialog.Close>
            <Button type="submit">Create project</Button>
          </AlertDialog.Actions>
        </form>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'New project' }));
  },
};

/**
 * "Delete project" starts a pretend request of three seconds. While it runs, Escape and Cancel do
 * nothing and the button shows progress; then the dialog closes.
 */
export const Pending: Story = {
  render: function PendingDialog() {
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);

    const start = () => {
      setPending(true);
      setTimeout(() => {
        setPending(false);
        setOpen(false);
      }, 3000);
    };

    return (
      <AlertDialog.Root open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialog.Trigger render={<Button variant="danger">Delete</Button>} />
        <AlertDialog.Popup tone="danger">
          <AlertDialog.Title>Delete Garden?</AlertDialog.Title>
          <AlertDialog.Description>
            {pending ? 'Deleting the project…' : 'This permanently deletes the project.'}
          </AlertDialog.Description>
          <AlertDialog.Actions>
            <AlertDialog.Close disabled={pending}>Cancel</AlertDialog.Close>
            <Button variant="danger" loading={pending} onClick={start}>
              Delete project
            </Button>
          </AlertDialog.Actions>
        </AlertDialog.Popup>
      </AlertDialog.Root>
    );
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = body(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Delete' }));
    await userEvent.click(await page.findByRole('button', { name: 'Delete project' }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.getByRole('alertdialog')).toBeVisible());
    await expect(page.getByRole('button', { name: 'Delete project' })).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(page.queryByRole('alertdialog')).not.toBeInTheDocument(), { timeout: 5000 });
  },
};
