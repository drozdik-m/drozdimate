import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { emptyExport, exportArea, exportBlock, exportEstimate } from '../export/exportSamples';
import { ReportTable } from './ReportTable';

const meta = {
  title: 'Projects/Report/ReportTable',
  component: ReportTable,
  args: exportBlock('table', 'effort-by-area', { parts: ['effort-by-area'] }),
} satisfies Meta<typeof ReportTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Without its detail Ranges and targets */
export const EffortByArea: Story = {};

/** Shares against their targets. The mark in a bar stands at the target */
export const EffortByAreaWithRanges: Story = { args: exportBlock('table', 'effort-by-area') };
export const IfRisksHappen: Story = { args: exportBlock('table', 'if-risks-happen') };
export const ToDo: Story = { args: exportBlock('table', 'to-do-Worth a check') };
export const WidestEstimates: Story = { args: exportBlock('table', 'widest-estimates') };
export const CostliestRisks: Story = { args: exportBlock('table', 'risk-overview-costliest') };
export const RisksByLevel: Story = { args: exportBlock('table', 'risk-overview') };

const million = { min: 1_000_000, mostLikely: 1_000_000, max: 1_000_000, expected: 1_000_000 };

export const LongNamesAndNumbers: Story = {
  args: exportBlock('table', 'effort-by-area', {
    from: {
      ...emptyExport,
      leafCount: 40,
      estimate: { ...exportEstimate, totals: { withoutWarranty: million, warranty: million, withWarranty: million } },
      areas: [
        exportArea('Migration of all data from the previous customer portal, including invoices of the last ten years', { numbers: million, actualShare: 90, status: 'farOff', leafCount: 40, missingCount: 7 }),
        exportArea('Störungsmeldung'.repeat(6), { numbers: million, actualShare: 10, status: 'bitOff' }),
      ],
    },
  }),
};

/** It scrolls inside itself, and the page does not */
export const PhoneWidth: Story = {
  args: exportBlock('table', 'effort-by-area'),
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
    const box = canvas.getByRole('region', { name: 'Effort by area' });
    await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
  },
};

export const WidestEstimatesOnAPhone: Story = { args: WidestEstimates.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
