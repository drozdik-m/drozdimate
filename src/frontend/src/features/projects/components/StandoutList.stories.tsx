import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { testProjectSummary } from '../summary/summarySamples';
import { StandoutList } from './StandoutList';

const nothing = { state: 'loaded' as const, entries: [], checkedCount: 3, limit: 10 };
const workItems = { ...nothing, ...testProjectSummary.workItemsThatStandOut };
const risks = { ...nothing, ...testProjectSummary.risksThatStandOut };

const meta = {
  title: 'Projects/Summary/StandoutList',
  component: StandoutList,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', kind: 'workItems', standouts: workItems },
} satisfies Meta<typeof StandoutList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Five of nine first, then all */
export const WorkItems: Story = {};
export const AllWorkItems: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show all 9' }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(9);
    await expect(canvas.getByRole('button', { name: 'Show the first 5' })).toHaveFocus();
  },
};
export const Risks: Story = { args: { kind: 'risks', standouts: risks } };
export const ManDays: Story = { args: { unit: 'md' } };
export const NothingStandsOut: Story = { args: { standouts: nothing } };
export const LongNames: Story = {
  args: {
    standouts: {
      ...workItems,
      entries: workItems.entries.slice(0, 2).map((entry) => ({
        ...entry,
        name: `${entry.name} on every device and browser the utility supports, including those of the call centre, and the repeated tests after every correction`,
        place: `${entry.place} › Second round › Regression › Everything found by the call centre`,
      })),
    },
  },
};
export const Loading: Story = { args: { standouts: { state: 'loading' } } };
export const Failed: Story = { args: { standouts: { state: 'failed', onRetry: fn(), retrying: false } } };
export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
export const RisksOnAPhone: Story = {
  args: { kind: 'risks', standouts: risks },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
