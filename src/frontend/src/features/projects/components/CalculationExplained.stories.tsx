import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { CalculationExplained } from './CalculationExplained';

const meta = {
  title: 'Projects/CalculationExplained',
  component: CalculationExplained,
} satisfies Meta<typeof CalculationExplained>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
export const Open: Story = { args: { defaultOpen: true } };

/** The formulas wrap instead of widening the page */
export const PhoneWidth: Story = {
  args: { defaultOpen: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
