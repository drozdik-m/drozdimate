import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { TotalNote } from '../estimation/notes';
import { defaultEstimation } from '../limits';
import { EffortSummary } from './EffortSummary';
import { WorkItemAreaHeading } from './WorkItemAreaHeading';
import { WorkItemTree } from './WorkItemTree';

const meta = {
  title: 'Projects/WorkItemAreaHeading',
  component: WorkItemAreaHeading,
  decorators: [
    // The tree sets the columns
    (Story) => (
      <WorkItemTree groups={[]} maxDepth={8} onMove={() => undefined}>
        <Story />
      </WorkItemTree>
    ),
    withRouter,
  ],
  args: { name: 'Analysis', count: 12, collapsed: false, onToggle: fn(), onAdd: fn() },
} satisfies Meta<typeof WorkItemAreaHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {};
export const Collapsed: Story = { args: { collapsed: true } };
export const NoItems: Story = { args: { count: 0 } };
export const LongName: Story = { args: { name: 'Integration with the accounting system of the client and its partners (phase 2), including the yearly export' } };

const summary = (
  <EffortSummary
    kind="area"
    name="Analysis"
    leafCount={22}
    missingCount={2}
    expected={490}
    range={{ low: 406, high: 574 }}
    note={<TotalNote of="area" projectId="demo" settings={defaultEstimation} />}
  />
);
export const WithSummary: Story = { args: { summary } };
export const WithSummaryCollapsed: Story = { args: { summary, collapsed: true } };
export const WithSummaryLongName: Story = { args: { ...LongName.args, summary } };

/** A million man-hours is the most a project can have. Nothing overlaps in the narrowest list with columns */
export const WithSummaryLargeNumbers: Story = {
  args: {
    summary: (
      <EffortSummary kind="area" name="Analysis" leafCount={1000} missingCount={0} expected={1_000_000} range={{ low: 912_345, high: 1_087_655 }} note="Large" />
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: '40rem' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const range = canvas.getByText('912,345 to 1,087,655 MH').getBoundingClientRect();
    await expect(range.right).toBeLessThan(canvas.getByText(/^1,000,000 MH/).getBoundingClientRect().left);
  },
};
export const WithSummaryNothingEstimated: Story = {
  args: { summary: <EffortSummary kind="area" name="Analysis" leafCount={4} missingCount={4} expected={0} note="Nothing to sum up yet" /> },
};
const phone = { viewport: { value: 'mobile1', isRotated: false } };
export const WithSummaryPhone: Story = { args: { summary }, globals: phone };
export const WithSummaryLongNamePhone: Story = { args: { ...LongName.args, summary }, globals: phone };
