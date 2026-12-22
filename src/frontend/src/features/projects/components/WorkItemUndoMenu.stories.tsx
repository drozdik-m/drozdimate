import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { WorkItemUndoMenu } from './WorkItemUndoMenu';

const meta = {
  title: 'Projects/WorkItemUndoMenu',
  component: WorkItemUndoMenu,
  args: { entries: [], onUndo: fn() },
} satisfies Meta<typeof WorkItemUndoMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const open: Story['play'] = async ({ canvas, canvasElement, userEvent }) => {
  await userEvent.click(canvas.getByRole('button'));
  const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
  await waitFor(() => expect(menu).toBeVisible());
};

export const NothingToUndo: Story = {};

export const SeveralDeletes: Story = {
  args: {
    entries: [
      { id: '3', title: '"Report"', restoring: false },
      { id: '2', title: '"Login" and 7 items under it', restoring: false },
      { id: '1', title: '"Sketches"', restoring: false, unavailable: 'Its area no longer exists.' },
    ],
  },
  play: open,
};

export const Restoring: Story = {
  args: {
    entries: [
      { id: '2', title: '"Login" and 7 items under it', restoring: true },
      { id: '1', title: '"Report"', restoring: false },
    ],
  },
  play: open,
};
