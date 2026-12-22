import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { NewWorkItemRow } from './NewWorkItemRow';
import { WorkItemTree } from './WorkItemTree';

const meta = {
  title: 'Projects/NewWorkItemRow',
  component: NewWorkItemRow,
  args: { level: 1, placeName: 'Analysis', onAdd: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <WorkItemTree groups={[]} maxDepth={8} onMove={fn()}>
        <Story />
      </WorkItemTree>
    ),
  ],
} satisfies Meta<typeof NewWorkItemRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};

export const Typed: Story = {
  args: { level: 3 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox'), 'Password reset');
  },
};

export const Invalid: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('textbox'));
    await userEvent.paste('n'.repeat(203));
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('alert')).toHaveTextContent('3 too long');
  },
};
