import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { defaultEstimation } from '../limits';
import type { EstimateSummary, RiskRangeSummary } from '../summary/projectSummary';
import { summarize } from '../summary/projectSummary';
import { exactly, sourcesOf, testProjectSummary } from '../summary/summarySamples';
import { FinalNumbers } from './FinalNumbers';
import { RiskRange, type RiskRangeProps } from './RiskRange';

const loaded = (estimate: EstimateSummary | undefined) => ({ state: 'loaded' as const, leafCount: 0, missingCount: 0, final: null, ...estimate });
const loadedRange = (range: RiskRangeSummary | undefined) => ({ state: 'loaded' as const, cases: [], riskCount: 0, notRatedCount: 0, ...range });
const testProject = loaded(testProjectSummary.estimate);
const large = summarize(sourcesOf({ workItems: [exactly(1_234_567.8)] })).estimate;

const riskRange = (props: Partial<RiskRangeProps> = {}) => <RiskRange projectId="demo" unit="mh" range={loadedRange(testProjectSummary.riskRange)} {...props} />;

const meta = {
  title: 'Projects/Summary/FinalNumbers',
  component: FinalNumbers,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', estimate: testProject, settings: defaultEstimation, warranty: 20, hasAreas: true, aside: riskRange() },
} satisfies Meta<typeof FinalNumbers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MissingEstimates: Story = {};
export const OneMissing: Story = { args: { estimate: { ...testProject, missingCount: 1 } } };
export const Complete: Story = { args: { estimate: { ...testProject, missingCount: 0 } } };
export const ManDays: Story = { args: { unit: 'md', aside: riskRange({ unit: 'md' }) } };
export const NoWarranty: Story = {
  args: { warranty: 0, estimate: { ...testProject, final: testProject.final && { ...testProject.final, withWarranty: testProject.final.withoutWarranty } } },
};
export const LargeNumbers: Story = {
  args: {
    estimate: loaded(large),
    aside: riskRange({
      range: {
        state: 'loaded',
        riskCount: 2,
        notRatedCount: 0,
        cases: [
          { kind: 'noneHappens', extraEffort: 0, withoutWarranty: 1_234_567.8, withWarranty: 1_481_481.4 },
          { kind: 'onAverage', extraEffort: 246_913.6, withoutWarranty: 1_481_481.4, withWarranty: 1_728_394.9 },
          { kind: 'allHappen', extraEffort: 1_234_567.8, withoutWarranty: 2_469_135.6, withWarranty: 2_716_049.2 },
        ],
      },
    }),
  },
};
export const NoRiskCounts: Story = { args: { aside: riskRange({ range: loadedRange(undefined) }) } };
export const NoAreas: Story = { args: { estimate: loaded(undefined), hasAreas: false } };
export const NoWorkItems: Story = { args: { estimate: loaded(undefined) } };
export const NothingEstimated: Story = { args: { estimate: { ...loaded(undefined), leafCount: 3, missingCount: 3 } } };
export const Loading: Story = { args: { estimate: { state: 'loading' }, aside: riskRange({ range: { state: 'loading' } }) } };
export const WorkItemsFailed: Story = {
  args: {
    estimate: { state: 'failed', onRetry: fn(), retrying: false },
    aside: riskRange({ range: { state: 'failed', onRetry: fn(), retrying: false } }),
  },
};
export const RisksFailed: Story = { args: { aside: riskRange({ range: { state: 'failed', onRetry: fn(), retrying: false } }) } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const LargeNumbersOnAPhone: Story = {
  args: LargeNumbers.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About If risks happen' }));
    const note = await screen.findByRole('dialog', { name: 'About If risks happen' });
    await waitFor(() => expect(within(note).getByRole('link', { name: 'How risks are rated' })).toBeVisible());
  },
};
