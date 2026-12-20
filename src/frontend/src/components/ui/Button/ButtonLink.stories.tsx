import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight } from 'lucide-react';
import { expect } from 'storybook/test';
import styles from './Button.stories.module.scss';
import { ButtonLink } from './ButtonLink';

const meta = {
  title: 'Components/ButtonLink',
  component: ButtonLink,
  tags: ['autodocs'],
  args: { href: '#pricing', children: 'See pricing' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    iconStart: { control: false },
    iconEnd: { control: false },
    render: { control: false },
  },
} satisfies Meta<typeof ButtonLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'See pricing' });
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(link).toHaveAttribute('href', '#pricing');
  },
};

export const Variants: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <ButtonLink {...args} variant="primary">
        Primary
      </ButtonLink>
      <ButtonLink {...args} variant="secondary" iconEnd={<ArrowRight />}>
        Secondary
      </ButtonLink>
      <ButtonLink {...args} variant="ghost">
        Ghost
      </ButtonLink>
    </div>
  ),
};

export const External: Story = {
  args: { href: 'https://base-ui.com', external: true, variant: 'secondary', children: 'Base UI docs' },
};

export const LongLabel: Story = {
  args: { children: 'Read the full pricing guide for teams, schools and nonprofit organisations' },
  render: (args) => (
    <div className={styles.Narrow}>
      <ButtonLink {...args} />
    </div>
  ),
};
