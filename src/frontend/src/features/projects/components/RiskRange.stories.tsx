import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { RiskRangeSummary } from '../summary/projectSummary';
import { testProjectSummary } from '../summary/summarySamples';
import { RiskRange } from './RiskRange';

const loaded = (range: RiskRangeSummary | undefined) => ({ state: 'loaded' as const, cases: [], riskCount: 0, notRatedCount: 0, ...range });
const testProject = loaded(testProjectSummary.riskRange);

const meta = {
  title: 'Projects/Summary/RiskRange',
  component: RiskRange,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', range: testProject },
} satisfies Meta<typeof RiskRange>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SomeDoNotCount: Story = {};
export const AllCount: Story = { args: { range: { ...testProject, riskCount: 9, notRatedCount: 0 } } };
export const ManDays: Story = { args: { unit: 'md' } };
export const NoneCounts: Story = { args: { range: loaded(undefined) } };
export const Loading: Story = { args: { range: { state: 'loading' } } };
export const Failed: Story = { args: { range: { state: 'failed', onRetry: fn(), retrying: false } } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
