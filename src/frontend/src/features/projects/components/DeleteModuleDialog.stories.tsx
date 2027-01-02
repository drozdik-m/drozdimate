import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { DeleteModuleDialog, type DeleteModuleDialogProps } from './DeleteModuleDialog';

// Owns `open` like the page, so Cancel and Escape work in the stories
function Demo(props: Omit<DeleteModuleDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete module
      </Button>
      <DeleteModuleDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

const meta = {
  title: 'Projects/Variants/DeleteModuleDialog',
  component: Demo,
  args: { moduleName: 'Online payments', entries: { workItemCount: 5, riskCount: 1, boundaryCount: 1 }, onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllKinds: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('alertdialog', { name: 'Delete “Online payments”?' });
    await expect(dialog).toHaveTextContent('5 work items, 1 risk and 1 boundary will lose this module.');
  },
};
export const OneEntry: Story = { args: { entries: { workItemCount: 1, riskCount: 0, boundaryCount: 0 } } };
export const NoEntries: Story = { args: { entries: { workItemCount: 0, riskCount: 0, boundaryCount: 0 } } };
export const GrownMeanwhile: Story = { args: { entries: { workItemCount: 7, riskCount: 1, boundaryCount: 1 }, hasGrown: true } };
export const Counting: Story = { args: { entries: undefined } };
export const CountFailed: Story = { args: { entries: undefined, onRetryEntries: fn() } };
export const Pending: Story = { args: { pending: true } };
export const Failed: Story = { args: { error: 'The module could not be deleted. Try again.' } };
