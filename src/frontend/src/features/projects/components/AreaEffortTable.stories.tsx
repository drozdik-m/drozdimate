import type { Meta, StoryContext, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { summarize, type AreaTable } from '../summary/projectSummary';
import { areasWith, exactly, sourcesOf, testProjectSources, testProjectSummary, workItem } from '../summary/summarySamples';
import { AreaEffortTable } from './AreaEffortTable';

const loaded = (table: AreaTable | undefined) => {
  if (!table) {
    throw new Error('The sample has areas and work items.');
  }
  return { state: 'loaded' as const, ...table };
};

async function showAverage({ canvas, userEvent }: Pick<StoryContext, 'canvas' | 'userEvent'>) {
  await userEvent.click(canvas.getByRole('button', { name: 'Show average' }));
  await expect(canvas.getByRole('button', { name: 'Hide average' })).toHaveFocus();
}

const longNames = areasWith(50, 50);
longNames.items[0].name = 'Documentation, training and handover to customer care, with all guides in three languages';
longNames.items[1].name = 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft';

const meta = {
  title: 'Projects/Summary/AreaEffortTable',
  component: AreaEffortTable,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', table: loaded(testProjectSummary.table), warranty: 20 },
} satisfies Meta<typeof AreaEffortTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};
export const WithAverage: Story = { play: showAverage };
export const ManDays: Story = { args: { unit: 'md' } };
export const TargetsNotComplete: Story = {
  args: {
    table: loaded(
      summarize({ ...testProjectSources, areas: testProjectSources.areas && { ...testProjectSources.areas, shareTotal: 90, sharesComplete: false } }).table,
    ),
  },
};
const twoAreas = [exactly(60), exactly(40, { areaId: 'area-2' })];
export const AllOnTarget: Story = { args: { table: loaded(summarize(sourcesOf({ areas: areasWith(60, 40), workItems: twoAreas })).table) } };
export const LongNames: Story = { args: { table: loaded(summarize(sourcesOf({ areas: longNames, workItems: twoAreas })).table) } };
export const LargeNumbers: Story = {
  args: {
    table: loaded(summarize(sourcesOf({ areas: areasWith(60, 40), workItems: [exactly(1_234_567.8), exactly(400_000, { areaId: 'area-2' })] })).table),
  },
  play: showAverage,
};
export const NoAreas: Story = { args: { table: loaded(summarize(sourcesOf({ areas: areasWith() })).table) } };
export const NothingEstimated: Story = { args: { table: loaded(summarize(sourcesOf({ areas: areasWith(60, 40), workItems: [workItem('A', null)] })).table) } };
export const Loading: Story = { args: { table: { state: 'loading' } } };
export const Failed: Story = { args: { table: { state: 'failed', onRetry: fn(), retrying: false } } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const LargeNumbersOnAPhone: Story = {
  ...LargeNumbers,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About Share' }));
    const note = await screen.findByRole('dialog', { name: 'About Share' });
    await waitFor(() => expect(within(note).getByRole('link', { name: 'Areas' })).toBeVisible());
  },
};
