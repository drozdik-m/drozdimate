import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { SummaryBoundary } from '../summary/projectSummary';
import { testProjectSummary } from '../summary/summarySamples';
import { BoundarySummary } from './BoundarySummary';

const items = testProjectSummary.boundaries ?? [];
const loaded = (boundaries: readonly SummaryBoundary[]) => ({ state: 'loaded' as const, items: boundaries });
const exclusion = (index: number, text: string): SummaryBoundary => ({
  key: `e${index}`,
  id: `e${index}`,
  type: 'exclusion',
  text,
  hasOutdatedSource: false,
});

const meta = {
  title: 'Projects/Summary/BoundarySummary',
  component: BoundarySummary,
  decorators: [withRouter],
  args: { projectId: 'demo', boundaries: loaded(items) },
} satisfies Meta<typeof BoundarySummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};
export const Unfolded: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Assumptions/ }));
    await userEvent.click(canvas.getByRole('button', { name: /^Constraints/ }));
    await expect(canvas.getByRole('button', { name: /^Constraints/ })).toHaveAttribute('aria-expanded', 'true');
  },
};
export const OutdatedSource: Story = { args: { boundaries: loaded(items.map((item, index) => ({ ...item, hasOutdatedSource: index % 2 === 0 }))) } };
export const NoExclusions: Story = { args: { boundaries: loaded(items.filter(({ type }) => type !== 'exclusion')) } };
export const NoBoundaries: Story = { args: { boundaries: loaded([]) } };
export const LongText: Story = {
  args: { boundaries: loaded([exclusion(1, 'We do not migrate old invoices. '.repeat(16).slice(0, 500)), { ...exclusion(2, 'x'.repeat(500)), hasOutdatedSource: true }]) },
};
export const FiveHundred: Story = {
  args: { boundaries: loaded(Array.from({ length: 500 }, (_, index) => exclusion(index, `Exclusion ${index + 1}: something the price does not include`))) },
};
export const Loading: Story = { args: { boundaries: { state: 'loading' } } };
export const Failed: Story = { args: { boundaries: { state: 'failed', onRetry: fn(), retrying: false } } };

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const LongTextOnAPhone: Story = { args: LongText.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
