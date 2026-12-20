import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Link } from './Link';

const meta = {
  title: 'Components/Link',
  component: Link,
  tags: ['autodocs'],
  args: { href: '#terms', children: 'terms of service' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['inline', 'standalone'] },
    render: { control: false },
  },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inline: Story = {
  render: (args) => (
    <p>
      By creating an account you agree to the <Link {...args} />. Příliš žluťoučký kůň úpěl ďábelské ódy.
    </p>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'terms of service' })).toHaveFocus();
  },
};

export const Standalone: Story = {
  args: { variant: 'standalone', children: 'View all projects' },
};

export const External: Story = {
  render: (args) => (
    <p>
      Components are built on{' '}
      <Link {...args} href="https://base-ui.com" external>
        Base UI
      </Link>
      , and the standalone form works too:{' '}
      <Link {...args} href="https://base-ui.com" external variant="standalone">
        Base UI docs
      </Link>
    </p>
  ),
};

export const LongText: Story = {
  render: (args) => (
    <p>
      Long links wrap with the text around them:{' '}
      <Link {...args}>
        read the complete guide to managing project permissions, shared folders and notification settings
      </Link>{' '}
      and continue on the next line.
    </p>
  ),
};
