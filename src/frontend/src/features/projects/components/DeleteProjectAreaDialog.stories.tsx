import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { DeleteProjectAreaDialog, type DeleteProjectAreaDialogProps } from './DeleteProjectAreaDialog';

// Owns `open` like the areas page, so Cancel and Escape work in the stories
function Demo(props: Omit<DeleteProjectAreaDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete area
      </Button>
      <DeleteProjectAreaDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

const meta = {
  title: 'Projects/DeleteProjectAreaDialog',
  component: Demo,
  args: { areaName: 'Design', onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog', { name: 'Delete the area "Design"?' })).toBeVisible();
  },
};

export const WithUnsavedChanges: Story = {
  args: { hasUnsavedChanges: true },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog')).toHaveTextContent('The unsaved changes in this row will be lost.');
  },
};

export const Pending: Story = {
  args: { pending: true },
};

export const Failed: Story = {
  args: { error: 'The area could not be deleted. Try again.' },
};

export const LongName: Story = {
  args: { areaName: 'Integration with the accounting system of the client and its partners (phase 2)' },
};
