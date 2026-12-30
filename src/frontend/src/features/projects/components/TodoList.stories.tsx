import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { testProject } from '@/test/testProject';
import { testProjectSummary } from '../summary/summarySamples';
import { todosOf, type SummaryTodo } from '../summary/todos';
import { SummarySection } from './SummarySection';
import { TodoList } from './TodoList';

const all: SummaryTodo[] = [
  { kind: 'estimateWorkItems', count: 14, outOf: 100 },
  { kind: 'fillAreas', count: 2 },
  { kind: 'rateRisks', count: 2, outOf: 11 },
  { kind: 'completeShares', count: 90, outOf: 12 },
  { kind: 'checkAreasFarOff', count: 1 },
  { kind: 'checkWorkItems', count: 9 },
  { kind: 'respondToRisks', count: 3 },
  { kind: 'addRisks', count: 0 },
  { kind: 'confirmAssumptions', count: 5 },
  { kind: 'checkOutdatedSources', count: 1 },
  { kind: 'addExclusions', count: 0 },
];

const meta = {
  title: 'Projects/Summary/TodoList',
  component: TodoList,
  decorators: [
    // As on the page, on the background of guidance
    (Story) => (
      <SummarySection title="To do before you send it" guidance>
        <Story />
      </SummarySection>
    ),
    withRouter,
  ],
  args: { projectId: 'demo', todos: todosOf(testProjectSummary, testProject.areas), checks: { state: 'loaded' } },
} satisfies Meta<typeof TodoList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};
export const AllEleven: Story = { args: { todos: all } };
export const EachWithOne: Story = {
  args: { todos: all.map((todo) => (todo.kind === 'completeShares' || todo.count === 0 ? todo : { ...todo, count: 1 })) },
};
export const WithoutAreas: Story = {
  args: {
    todos: [
      { kind: 'completeShares', count: 0, outOf: 0 },
      { kind: 'addRisks', count: 0 },
      { kind: 'addExclusions', count: 0 },
    ],
  },
};
export const NothingLeft: Story = { args: { todos: [] } };
export const SomeChecksNotMade: Story = { args: { checks: { state: 'failed', onRetry: fn(), retrying: false } } };
export const Loading: Story = { args: { todos: [], checks: { state: 'loading' } } };
export const PhoneWidth: Story = {
  args: { todos: all },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
