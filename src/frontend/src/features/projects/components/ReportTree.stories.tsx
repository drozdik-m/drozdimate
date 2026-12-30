import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { testProject } from '@/test/testProject';
import type { TreeItem } from '../export/blocks';
import { exportBlock } from '../export/exportSamples';
import { ReportTree } from './ReportTree';

/** The section of an area of the Test Project */
function keyOf(areaName: string): string {
  return `work-items-${testProject.export.areas.find(({ name }) => name === areaName)?.id ?? areaName}`;
}

const meta = {
  title: 'Projects/Report/ReportTree',
  component: ReportTree,
  args: exportBlock('tree', keyOf('Backend development'), { parts: ['work-items'] }),
} satisfies Meta<typeof ReportTree>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Names and expected effort, with the sums of the branches */
export const WithoutDetails: Story = {};
export const WithDetails: Story = { args: exportBlock('tree', keyOf('Backend development')) };
export const NotEstimated: Story = { args: exportBlock('tree', keyOf('Data migration')) };

const deep: readonly TreeItem[] = Array.from({ length: 8 }, (_, index) => ({
  key: `level-${index}`,
  level: index + 1,
  name: `Level ${index + 1} with a name that needs a little more room`,
  isBranch: index < 7,
  effort: '1,234.5\u00a0MH',
}));

export const EightLevels: Story = { args: { items: deep } };

export const LongDescription: Story = {
  args: { items: [{ key: 'a', level: 1, name: 'Billing', isBranch: false, effort: '40.0\u00a0MH', description: 'Talk to the billing system.\n\n'.repeat(180).slice(0, 5000) }] },
};

export const PhoneWidth: Story = { args: { ...WithDetails.args }, globals: { viewport: { value: 'mobile1', isRotated: false } } };

export const EightLevelsOnAPhone: Story = {
  args: EightLevels.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
