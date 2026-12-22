import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { Tooltip } from './Tooltip';

const meta = {
  title: 'Components/Tooltip',
  component: Tooltip,
  tags: ['autodocs'],
  args: { content: 'Work items can have at most 8 levels.', children: <Button variant="secondary">Add child</Button> },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

const shown = (canvasElement: HTMLElement) =>
  waitFor(() => expect(within(canvasElement.ownerDocument.body).getByRole('tooltip')).toBeVisible(), { timeout: 3000 });

export const Hover: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button'));
    await shown(canvasElement);
  },
};

export const Focus: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    await shown(canvasElement);
  },
};
