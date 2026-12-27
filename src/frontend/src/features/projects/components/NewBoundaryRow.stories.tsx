import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { BoundaryGroups } from './BoundaryGroups';
import { longestText } from './boundaryDemoData';
import { NewBoundaryRow } from './NewBoundaryRow';

const meta = {
  title: 'Projects/NewBoundaryRow',
  component: NewBoundaryRow,
  args: { type: 'constraint', count: 12, onAdd: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <BoundaryGroups groups={[]} onMove={fn()}>
        <Story />
      </BoundaryGroups>
    ),
  ],
} satisfies Meta<typeof NewBoundaryRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};

/** Grows with its text */
export const Typed: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox');
    const empty = input.getBoundingClientRect().height;
    await userEvent.click(input);
    await userEvent.paste(longestText);
    await expect(input.getBoundingClientRect().height).toBeGreaterThan(empty);
    await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight + 1);
  },
};

export const TooLong: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('textbox'));
    await userEvent.paste(`${longestText} And twelve.`);
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('alert')).toHaveTextContent('12 characters too long. A boundary can have at most 500.');
  },
};

/** Nothing is added when a pasted list does not fit */
export const PastedTooMany: Story = {
  args: { count: 498 },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('textbox'));
    await userEvent.paste('- One\n- Two\n- Three');
    await expect(canvas.getByRole('alert')).toHaveTextContent('A project can have at most 500 boundaries. You can still add 2.');
    await expect(args.onAdd).not.toHaveBeenCalled();
  },
};
