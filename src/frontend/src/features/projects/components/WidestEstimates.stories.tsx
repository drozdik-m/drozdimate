import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { testProjectSummary } from '../summary/summarySamples';
import { SummarySection } from './SummarySection';
import { WidestEstimates } from './WidestEstimates';

const nothing = { state: 'loaded' as const, entries: [], checkedCount: 3, limit: 10 };
const nine = { ...nothing, ...testProjectSummary.workItemsThatStandOut };
const phone = { viewport: { value: 'mobile1', isRotated: false } };

const meta = {
  title: 'Projects/Summary/WidestEstimates',
  component: WidestEstimates,
  decorators: [withRouter],
  // As on the page, where the table stands on a background
  render: (args) => (
    <SummarySection title="Widest estimates" guidance>
      <WidestEstimates {...args} />
    </SummarySection>
  ),
  args: { projectId: 'demo', unit: 'mh', standouts: nine },
} satisfies Meta<typeof WidestEstimates>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Five of nine */
export const TestProject: Story = {};
export const ShowAll: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show all 9' }));
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(9);
    await expect(canvas.getByRole('button', { name: 'Show the first 5' })).toHaveFocus();
  },
};
export const ManDays: Story = { args: { unit: 'md' } };
export const LongNames: Story = {
  args: {
    standouts: {
      ...nine,
      entries: nine.entries.slice(0, 2).map((entry) => ({
        ...entry,
        name: `${entry.name} on every device and browser the utility supports, including those of the call centre, and the repeated tests after every correction`,
        place: `${entry.place} › Second round › Regression › Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft`,
      })),
    },
  },
};
export const LargeNumbers: Story = {
  args: {
    standouts: {
      ...nine,
      entries: nine.entries.slice(0, 3).map(({ min, max, gap, expected, ...entry }) => ({
        ...entry,
        min: min * 3000,
        max: max * 3000,
        gap: gap * 3000,
        expected: expected * 3000,
      })),
    },
  },
};
export const NothingStandsOut: Story = { args: { standouts: nothing } };
export const Loading: Story = { args: { standouts: { state: 'loading' } } };
export const Failed: Story = { args: { standouts: { state: 'failed', onRetry: fn(), retrying: false } } };
export const PhoneWidth: Story = { globals: phone };
export const LargeNumbersOnAPhone: Story = { ...LargeNumbers, globals: phone };
