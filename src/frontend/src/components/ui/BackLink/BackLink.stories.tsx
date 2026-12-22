import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { BackLink } from './BackLink';

const meta = {
  title: 'Components/BackLink',
  component: BackLink,
  tags: ['autodocs'],
  args: { href: '#projects', children: 'All projects' },
  argTypes: { render: { control: false } },
} satisfies Meta<typeof BackLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'All projects' })).toHaveFocus();
  },
};

export const LongText: Story = {
  args: { children: 'Integration with the accounting system of the client and its partners, including the second phase' },
};
