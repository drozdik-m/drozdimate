import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { exportBlock } from '../export/exportSamples';
import { impactAxis } from '../risks/riskMatrix';
import type { RiskImpact, RiskLikelihood } from '../risks/riskScales';
import { ReportMatrix } from './ReportMatrix';

const meta = {
  title: 'Projects/Report/ReportMatrix',
  component: ReportMatrix,
  args: exportBlock('matrix', 'risk-overview'),
} satisfies Meta<typeof ReportMatrix>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};

const counts: Partial<Record<`${RiskLikelihood} ${RiskImpact}`, number>> = { 'likely severe': 500, 'likely major': 6, 'possible major': 5, 'unlikely moderate': 1, 'rare minor': 2 };

/** From six on, a number takes the place of the dots */
export const ManyRisks: Story = {
  args: { countOf: (likelihood, impact) => counts[`${likelihood} ${impact}`] ?? 0 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('cell', { name: /^500 risks, / })).toBeVisible();
    await expect(canvas.getByRole('cell', { name: /^1 risk, / })).toBeVisible();
  },
};

export const NothingEstimated: Story = { args: { columns: impactAxis(null), countOf: () => 0 } };
export const PhoneWidth: Story = { args: ManyRisks.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
