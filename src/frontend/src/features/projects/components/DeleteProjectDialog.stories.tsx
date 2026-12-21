import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { DeleteProjectDialog, type DeleteProjectDialogProps } from './DeleteProjectDialog';

// Owns `open` like DeleteProjectArea, so Cancel and Escape work in the stories
function Demo(props: Omit<DeleteProjectDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete project
      </Button>
      <DeleteProjectDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

const meta = {
  title: 'Projects/DeleteProjectDialog',
  component: Demo,
  args: { projectName: 'Garden plan', onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const StepOne: Story = {
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog', { name: 'Delete Garden plan?' })).toBeVisible();
  },
};

export const StepTwoNotMatching: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const page = body(canvasElement);
    await userEvent.click(await page.findByRole('button', { name: 'Continue' }));
    await userEvent.type(page.getByRole('textbox', { name: 'Type the project name to confirm' }), 'garden plan');
    await expect(page.getByRole('button', { name: 'Delete project' })).toBeDisabled();
  },
};

export const StepTwoMatching: Story = {
  play: async ({ args, canvasElement, userEvent }) => {
    const page = body(canvasElement);
    await userEvent.click(await page.findByRole('button', { name: 'Continue' }));
    await userEvent.type(page.getByRole('textbox', { name: 'Type the project name to confirm' }), 'Garden plan');
    const remove = page.getByRole('button', { name: 'Delete project' });
    await expect(remove).toBeEnabled();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const Pending: Story = {
  args: { pending: true },
  play: async ({ canvasElement, userEvent }) => {
    const page = body(canvasElement);
    await userEvent.click(await page.findByRole('button', { name: 'Continue' }));
  },
};

export const Failed: Story = {
  args: { error: 'The project could not be deleted. Try again.' },
  play: async ({ canvasElement, userEvent }) => {
    const page = body(canvasElement);
    await userEvent.click(await page.findByRole('button', { name: 'Continue' }));
    await userEvent.type(page.getByRole('textbox', { name: 'Type the project name to confirm' }), 'Garden plan');
  },
};

export const LongName: Story = {
  args: { projectName: 'South garden redesign with the shared allotment beds and the new greenhouse  (2027)' },
};
