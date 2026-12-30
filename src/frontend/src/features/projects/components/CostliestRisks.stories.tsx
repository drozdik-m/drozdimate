import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { testProjectSummary } from '../summary/summarySamples';
import { CostliestRisks } from './CostliestRisks';
import { SummarySection } from './SummarySection';

const nothing = { state: 'loaded' as const, entries: [], checkedCount: 3, limit: 10 };
const four = { ...nothing, ...testProjectSummary.risksThatStandOut };
const seven = Array.from({ length: 7 }, (_, index) => ({ ...four.entries[index % four.entries.length], key: `risk-${index}` }));
/** As long as a risk may be */
const longText = 'Because the client has not decided who answers the questions of the customers, the texts may change until the last week. '.repeat(5).slice(0, 500);
const phone = { viewport: { value: 'mobile1', isRotated: false } };

const meta = {
  title: 'Projects/Summary/CostliestRisks',
  component: CostliestRisks,
  decorators: [withRouter],
  // As on the page, where the table stands on a background
  render: (args) => (
    <SummarySection title="Costliest on average" level={4} guidance>
      <CostliestRisks {...args} />
    </SummarySection>
  ),
  args: { projectId: 'demo', unit: 'mh', standouts: four },
} satisfies Meta<typeof CostliestRisks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};
export const Seven: Story = { args: { standouts: { ...four, entries: seven } } };
export const ShowAll: Story = {
  ...Seven,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show all 7' }));
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(7);
    await expect(canvas.getByRole('button', { name: 'Show the first 5' })).toHaveFocus();
  },
};
export const ManDays: Story = { args: { unit: 'md' } };
export const LongTexts: Story = { args: { standouts: { ...four, entries: four.entries.slice(0, 2).map((entry) => ({ ...entry, text: longText })) } } };
export const NothingStandsOut: Story = { args: { standouts: nothing } };
export const Loading: Story = { args: { standouts: { state: 'loading' } } };
export const Failed: Story = { args: { standouts: { state: 'failed', onRetry: fn(), retrying: false } } };
export const PhoneWidth: Story = { globals: phone };
export const LongTextsOnAPhone: Story = { ...LongTexts, globals: phone };
