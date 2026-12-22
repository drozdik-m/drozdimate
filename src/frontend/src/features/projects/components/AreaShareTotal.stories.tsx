import type { Meta, StoryObj } from '@storybook/react-vite';
import { AreaShareTotal } from './AreaShareTotal';

const meta = {
  title: 'Projects/AreaShareTotal',
  component: AreaShareTotal,
  args: { shareTotal: 100, sharesComplete: true },
} satisfies Meta<typeof AreaShareTotal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {};

export const Under: Story = {
  args: { shareTotal: 90, sharesComplete: false },
};

export const Over: Story = {
  args: { shareTotal: 110, sharesComplete: false },
};

export const WithUnsavedPreview: Story = {
  args: { shareTotal: 90, sharesComplete: false, previewTotal: 100 },
};

export const Narrow: Story = {
  args: { shareTotal: 45, sharesComplete: false, previewTotal: 145 },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
