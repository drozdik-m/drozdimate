import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { LoadingState } from './LoadingState';
import styles from './LoadingState.stories.module.scss';

const meta = {
  title: 'Components/LoadingState',
  component: LoadingState,
  tags: ['autodocs'],
} satisfies Meta<typeof LoadingState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading');
  },
};

export const WithLabel: Story = {
  args: { label: 'Loading the user count…' },
};

/** The spinner stands still, as it does for people who ask their system for less motion */
export const ReducedMotion: Story = {
  args: { label: 'Loading…' },
  render: (args) => (
    <div className={styles.ReducedMotion}>
      <LoadingState {...args} />
    </div>
  ),
};
