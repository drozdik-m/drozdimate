import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { riskOverviewOf, type RiskOverview } from '../summary/projectSummary';
import { idOf, riskOf, testProjectSummary } from '../summary/summarySamples';
import { RiskHeatMap } from './RiskHeatMap';

const testProject: RiskOverview = testProjectSummary.risks ?? riskOverviewOf([], null, idOf);

const many = (count: number, likelihood: 'likely' | 'possible' | 'unlikely', impact: 'minor' | 'moderate' | 'severe') =>
  Array.from({ length: count }, (_, index) => riskOf(`Risk ${index + 1}, ${likelihood} and ${impact}`, [likelihood, impact]));

const meta = {
  title: 'Projects/Summary/RiskHeatMap',
  component: RiskHeatMap,
  decorators: [withRouter],
  args: { projectId: 'demo', unit: 'mh', risks: testProject },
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

/** One, eight, nine and 500 risks in a cell */
export const ManyRisks: Story = {
  args: {
    risks: riskOverviewOf(
      [...many(1, 'likely', 'minor'), ...many(8, 'likely', 'severe'), ...many(9, 'possible', 'moderate'), ...many(500, 'unlikely', 'minor')],
      2529,
      idOf,
    ),
  },
};

/** The work items could not be loaded */
export const WithoutEffort: Story = {
  args: { risks: { ...testProject, projectEffort: undefined, rated: testProject.rated.map((risk) => ({ ...risk, expected: null })) } },
};

export const ManDays: Story = { args: { unit: 'md' } };
export const NoRisks: Story = { args: { risks: riskOverviewOf([], 2529, idOf) } };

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
  args: ManyRisks.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
