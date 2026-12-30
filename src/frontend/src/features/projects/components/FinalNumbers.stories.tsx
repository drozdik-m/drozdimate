import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { EstimateSummary } from '../summary/projectSummary';
import { exactly, sourcesOf, testProjectSummary } from '../summary/summarySamples';
import { summarize } from '../summary/projectSummary';
import { defaultEstimation } from '../limits';
import { FinalNumbers } from './FinalNumbers';

const loaded = (estimate: EstimateSummary | undefined) => ({ state: 'loaded' as const, leafCount: 0, missingCount: 0, final: null, ...estimate });
const testProject = loaded(testProjectSummary.estimate);

const meta = {
  title: 'Projects/Summary/FinalNumbers',
  component: FinalNumbers,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', estimate: testProject, settings: defaultEstimation, warranty: 20, hasAreas: true },
} satisfies Meta<typeof FinalNumbers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MissingEstimates: Story = {};
export const Complete: Story = { args: { estimate: { ...testProject, missingCount: 0 } } };
export const ManDays: Story = { args: { unit: 'md' } };
export const NoWarranty: Story = {
  args: { warranty: 0, estimate: { ...testProject, final: testProject.final && { ...testProject.final, withWarranty: testProject.final.withoutWarranty } } },
};
export const LargeNumbers: Story = { args: { estimate: loaded(summarize(sourcesOf({ workItems: [exactly(1_234_567.8)] })).estimate) } };
export const NoAreas: Story = { args: { estimate: loaded(undefined), hasAreas: false } };
export const NoWorkItems: Story = { args: { estimate: loaded(undefined) } };
export const NothingEstimated: Story = { args: { estimate: { ...loaded(undefined), leafCount: 3, missingCount: 3 } } };
export const Loading: Story = { args: { estimate: { state: 'loading' } } };
export const Failed: Story = { args: { estimate: { state: 'failed', onRetry: fn(), retrying: false } } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About the number without warranty' }));
    const note = await screen.findByRole('dialog', { name: 'About the number without warranty' });
    await waitFor(() => expect(within(note).getByRole('link', { name: 'Estimation settings' })).toBeVisible());
  },
};
