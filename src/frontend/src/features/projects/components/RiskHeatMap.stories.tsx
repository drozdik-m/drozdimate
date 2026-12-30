import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { RiskImpact, RiskLikelihood } from '../risks/riskScales';
import { reserveNote } from '../risks/riskTexts';
import { riskOverviewOf, type ReserveSummary, type RiskOverview } from '../summary/projectSummary';
import { idOf, riskOf, testProjectSummary } from '../summary/summarySamples';
import { RiskFigures, type RiskFiguresProps } from './RiskFigures';
import { RiskHeatMap } from './RiskHeatMap';

const testProject: RiskOverview = testProjectSummary.risks ?? riskOverviewOf([], null, idOf);

const reserveOf = (values: Partial<ReserveSummary> = {}) => ({
  state: 'loaded' as const,
  effort: 404.64,
  share: 16,
  projectEffort: 2529,
  riskCount: 11,
  notRatedCount: 2,
  withoutImpactCount: 0,
  ...values,
});

const figures = (risks: RiskOverview, reserve: RiskFiguresProps['reserve'] = reserveOf(), unit: RiskFiguresProps['unit'] = 'mh') => (
  <RiskFigures unit={unit} risks={risks} reserve={reserve} note={reserveNote('demo')} />
);

const many = (count: number, likelihood: RiskLikelihood, impact: RiskImpact) =>
  Array.from({ length: count }, (_, index) => riskOf(`Risk ${index + 1}, ${likelihood} and ${impact}`, [likelihood, impact]));

const meta = {
  title: 'Projects/Summary/RiskHeatMap',
  component: RiskHeatMap,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', risks: testProject, aside: figures(testProject) },
} satisfies Meta<typeof RiskHeatMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TestProject: Story = {};

export const OpenCell: Story = {
  play: async ({ canvas, userEvent }) => {
    const [cell] = canvas.getAllByRole('button', { name: /: \d+ risks?$/ });
    await userEvent.click(cell);
    const list = await screen.findByRole('dialog', { name: cell.getAttribute('aria-label') ?? '' });
    await waitFor(() => expect(within(list).getAllByRole('link')[0]).toBeVisible());
  },
};

const crowded = riskOverviewOf(
  [...many(1, 'likely', 'minor'), ...many(5, 'likely', 'severe'), ...many(6, 'possible', 'moderate'), ...many(500, 'unlikely', 'minor')],
  2529,
  idOf,
);

/** One, five, six and 500 risks in a cell */
export const ManyRisks: Story = { args: { risks: crowded, aside: figures(crowded, reserveOf({ effort: 1_234_567, share: 48_816.4 })) } };

const withoutEffort: RiskOverview = { ...testProject, projectEffort: undefined, rated: testProject.rated.map((risk) => ({ ...risk, expected: null })) };

/** The work items could not be loaded */
export const WithoutEffort: Story = {
  args: { risks: withoutEffort, aside: figures(withoutEffort, { state: 'failed', onRetry: fn(), retrying: false }) },
};

export const ReserveLoading: Story = { args: { aside: figures(testProject, { state: 'loading' }) } };
export const ManDays: Story = { args: { unit: 'md', aside: figures(testProject, reserveOf(), 'md') } };

const notRated = riskOverviewOf([riskOf('Not rated', null)], 2529, idOf);
export const NoReserve: Story = { args: { risks: notRated, aside: figures(notRated, reserveOf({ effort: null, share: null })) } };

/** Tab opens a cell and leads into its list */
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    const [cell] = canvas.getAllByRole('button', { name: /: \d+ risks?$/ });
    // The icon comes first and opens its note, which Escape closes again
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    await userEvent.tab();
    await waitFor(() => expect(cell).toHaveFocus());
    const list = await screen.findByRole('dialog', { name: cell.getAttribute('aria-label') ?? '' });
    await waitFor(() => expect(list).toBeVisible());
    await userEvent.tab();
    await waitFor(() => expect(within(list).getByRole('region')).toHaveFocus());
    await userEvent.tab();
    await waitFor(() => expect(within(list).getAllByRole('link')[0]).toHaveFocus());
  },
};

/** 360 points, the narrowest common phone */
export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
export const ManyRisksOnAPhone: Story = { ...PhoneWidth, args: ManyRisks.args };
