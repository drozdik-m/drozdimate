import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { DeleteVariantDialog, type DeleteVariantDialogProps } from './DeleteVariantDialog';

// Owns `open` like the page, so Cancel and Escape work in the stories
function Demo(props: Omit<DeleteVariantDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete variant
      </Button>
      <DeleteVariantDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

const meta = {
  title: 'Projects/Variants/DeleteVariantDialog',
  component: Demo,
  args: { variantName: 'Basic portal', onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Asking: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('alertdialog', { name: 'Delete “Basic portal”?' });
    await expect(dialog).toHaveTextContent('No work is deleted, only this choice of modules. This cannot be undone.');
  },
};
export const Deleting: Story = { args: { pending: true } };
export const Failed: Story = { args: { error: 'The variant could not be deleted. Try again.' } };
