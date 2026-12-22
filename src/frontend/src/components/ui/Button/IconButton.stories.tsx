import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pencil, Search, Settings, Trash2, X } from 'lucide-react';
import { expect, fn } from 'storybook/test';
import styles from './Button.stories.module.scss';
import { IconButton } from './IconButton';

const meta = {
  title: 'Components/IconButton',
  component: IconButton,
  tags: ['autodocs'],
  args: { label: 'Settings', icon: <Settings />, onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost', 'ghostDanger', 'danger'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    icon: { control: false },
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: args.label });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Variants: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <IconButton {...args} variant="primary" label="Edit" icon={<Pencil />} />
      <IconButton {...args} variant="secondary" label="Search" icon={<Search />} />
      <IconButton {...args} variant="ghost" label="Close" icon={<X />} />
      <IconButton {...args} variant="ghostDanger" label="Remove" icon={<Trash2 />} />
      <IconButton {...args} variant="danger" label="Delete" icon={<Trash2 />} />
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <IconButton {...args} size="sm" label="Settings, small" />
      <IconButton {...args} size="md" label="Settings, medium" />
      <IconButton {...args} size="lg" label="Settings, large" />
    </div>
  ),
  play: async ({ canvas }) => {
    // WCAG 2.2 AA target size: at least 24 by 24 CSS pixels
    const small = canvas.getByRole('button', { name: 'Settings, small' }).getBoundingClientRect();
    await expect(small.width).toBeGreaterThanOrEqual(24);
    await expect(small.height).toBeGreaterThanOrEqual(24);
  },
};

export const Disabled: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <IconButton {...args} variant="primary" label="Edit" icon={<Pencil />} disabled />
      <IconButton {...args} variant="secondary" label="Search" icon={<Search />} disabled />
      <IconButton {...args} variant="ghost" label="Close" icon={<X />} disabled />
      <IconButton {...args} variant="danger" label="Delete" icon={<Trash2 />} disabled />
    </div>
  ),
};

export const Loading: Story = {
  args: { loading: true, label: 'Delete', icon: <Trash2 />, variant: 'danger' },
};
