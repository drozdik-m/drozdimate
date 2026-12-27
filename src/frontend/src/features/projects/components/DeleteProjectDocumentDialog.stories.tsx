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
  args: { documentName: 'Requirements v1', boundaryCount: 0, onConfirm: fn() },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Open: Story = {
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('alertdialog', { name: 'Delete the document "Requirements v1"?' })).toBeVisible();
    await expect(body(canvasElement).queryByText(/boundar/)).not.toBeInTheDocument();
  },
};

/** Boundaries that have the document as their source stay, without it */
export const OneBoundary: Story = { args: { boundaryCount: 1 } };

export const SeveralBoundaries: Story = {
  args: { boundaryCount: 3 },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByText(/3 boundaries will lose their source\./)).toBeInTheDocument();
  },
};

/** The document cannot be deleted until the number is known */
export const CountingBoundaries: Story = {
  args: { boundaryCount: undefined },
  play: async ({ canvasElement }) => {
    await expect(await body(canvasElement).findByRole('button', { name: 'Delete document' })).toBeDisabled();
  },
};

export const CountFailed: Story = { args: { boundaryCount: undefined, onRetryCount: fn() } };

export const Deleting: Story = { args: { pending: true } };

export const Failed: Story = { args: { error: 'The document could not be deleted. Try again.' } };

export const LongName: Story = {
  args: { documentName: 'Requirements for the customer portal, billing, metering and the migration of all existing contracts' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
