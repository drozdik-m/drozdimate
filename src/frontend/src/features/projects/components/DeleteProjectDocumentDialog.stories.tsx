import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { DeleteProjectDocumentDialog, type DeleteProjectDocumentDialogProps } from './DeleteProjectDocumentDialog';

// Owns `open` like the document's page, so Cancel and Escape work in the stories
function Demo(props: Omit<DeleteProjectDocumentDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="ghostDanger" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <DeleteProjectDocumentDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

const meta = {
  title: 'Projects/DeleteProjectDocumentDialog',
  component: Demo,
  args: { documentName: 'Requirements v1', onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Open: Story = {
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog', { name: 'Delete the document "Requirements v1"?' })).toBeVisible();
  },
};

export const Deleting: Story = { args: { pending: true } };

export const Failed: Story = { args: { error: 'The document could not be deleted. Try again.' } };

export const LongName: Story = {
  args: { documentName: 'Requirements for the customer portal, billing, metering and the migration of all existing contracts' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
