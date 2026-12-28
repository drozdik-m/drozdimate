import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { RisksExplained } from './RisksExplained';

const meta = {
  title: 'Projects/RisksExplained',
  component: RisksExplained,
  decorators: [withRouter],
  args: { projectId: 'demo', expectedEffort: 2529 },
} satisfies Meta<typeof RisksExplained>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithExpectedEffort: Story = {};
export const NothingEstimated: Story = { args: { expectedEffort: null } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
