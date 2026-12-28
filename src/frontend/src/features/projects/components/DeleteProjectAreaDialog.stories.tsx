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
  args: { areaName: 'Design', workItemCount: 0, linkedRiskCount: 0, onConfirm: fn() },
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

export const WithWorkItems: Story = {
  args: { workItemCount: 12 },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog')).toHaveTextContent('The 12 work items in it are deleted too.');
  },
};

export const CountLoading: Story = {
  args: { workItemCount: undefined },
};

export const OneRisk: Story = {
  args: { workItemCount: 12, linkedRiskCount: 1 },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog')).toHaveTextContent('1 risk will lose its link to a work item.');
  },
};

export const SeveralRisks: Story = {
  args: { workItemCount: 12, linkedRiskCount: 2 },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog')).toHaveTextContent('2 risks will lose their link to a work item.');
  },
};

export const RisksLoading: Story = { args: { workItemCount: 12, linkedRiskCount: undefined } };

export const RisksFailed: Story = { args: { workItemCount: 12, linkedRiskCount: undefined, onRetryRisks: fn() } };

export const CountGrown: Story = {
  args: { workItemCount: 14, hasGrown: true },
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
