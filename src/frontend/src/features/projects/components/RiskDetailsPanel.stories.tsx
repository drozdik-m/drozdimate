import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { riskDescriptionMaxLength, riskResponseNoteMaxLength } from '../limits';
import { demoBoundaries, demoEffort, demoRisk, demoWorkItems } from './riskDemoData';
import styles from './RiskDemo.module.scss';
import { RiskDetailsPanel } from './RiskDetailsPanel';
import { RiskRows } from './RiskRows';

const empty = demoRisk('gateway', { text: 'The payment gateway may change, which means writing the integration again.' });
const filled = {
  ...empty,
  description: 'Finance mentioned the new bank at the kick-off meeting.\n\nNobody has decided yet.',
  rating: { likelihood: 'possible', impact: 'major' },
  response: 'reduce',
  responseNote: 'We ask in every weekly meeting.',
  workItemId: 'gateway',
  boundaryId: 'same',
} as const;

const meta = {
  title: 'Projects/RiskDetailsPanel',
  component: RiskDetailsPanel,
  args: {
    risk: filled,
    projectId: 'demo',
    expectedEffort: demoEffort,
    focusOnMount: false,
    workItems: { state: 'loaded', options: demoWorkItems },
    boundaries: { state: 'loaded', options: demoBoundaries },
    status: {},
    onClose: fn(),
    onDraftChange: fn(),
    onDescribe: fn(),
    onRate: fn(),
    onSetImpactMh: fn(),
    onRespond: fn(),
    onNoteResponse: fn(),
    onLinkWorkItem: fn(),
    onLinkBoundary: fn(),
    actions: { onRetry: fn(), onDiscard: fn(), onLoadLatest: fn() },
  },
  decorators: [
    (Story) => (
      <RiskRows groups={[]} onMove={fn()}>
        <Story />
      </RiskRows>
    ),
    withRouter,
  ],
} satisfies Meta<typeof RiskDetailsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { risk: empty, focusOnMount: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /^Likely, Minor/ })).toHaveFocus();
  },
};

export const Filled: Story = {};

export const OwnImpact: Story = {
  args: { risk: { ...filled, impactMh: 120 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Used instead of about 253 MH from the matrix.')).toBeVisible();
  },
};

export const OwnImpactWithoutRating: Story = {
  args: { risk: { ...empty, impactMh: 40 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Pick a cell to say how likely it is/)).toBeVisible();
  },
};

export const NothingEstimated: Story = {
  args: { expectedEffort: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Estimate some work items to see it in MH/)).toBeVisible();
  },
};

/** Every typed value says what is wrong, and the details stay open */
export const OverTheLimits: Story = {
  args: { risk: { ...filled, description: 'd'.repeat(riskDescriptionMaxLength - 2), responseNote: 'n'.repeat(riskResponseNoteMaxLength - 2) } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: /^Impact/ }), '10001');
    for (const name of [/^Note/, /^Description/]) {
      await userEvent.click(canvas.getByRole('textbox', { name }));
      await userEvent.paste('12345');
    }
    await userEvent.click(canvas.getByRole('button', { name: /^Close/ }));
    await expect(await canvas.findByText('The impact of a risk must be from 0 to 10,000 man-hours.')).toBeVisible();
    await expect(canvas.getAllByText(/cannot be longer than/)).toHaveLength(2);
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const ListsLoading: Story = { args: { workItems: { state: 'loading' }, boundaries: { state: 'loading' }, expectedEffort: undefined } };

export const ListsFailed: Story = {
  args: {
    workItems: { state: 'failed', onRetry: fn(), retrying: false },
    boundaries: { state: 'failed', onRetry: fn(), retrying: false },
    expectedEffort: undefined,
  },
};

export const ListsEmpty: Story = {
  args: { risk: empty, workItems: { state: 'loaded', options: [] }, boundaries: { state: 'loaded', options: [] }, expectedEffort: null },
};

const changed = { reason: 'changed', message: 'Someone changed this risk after you opened it, so your change was not saved.' } as const;

export const Conflict: Story = { args: { status: { impactMhFailure: changed, responseNoteFailure: changed, descriptionFailure: changed } } };

/** The explanations are read before choosing */
export const ResponseOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: /^Response/ }));
    await waitFor(() => expect(screen.getByRole('option', { name: /^Avoid/ })).toBeVisible());
  },
};

/** 328 points wide, a phone of 360 points without the page's edges */
export const PhoneWidth: Story = {
  args: { risk: { ...filled, impactMh: 120 } },
  decorators: [
    (Story) => (
      <div className={styles.phone}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, canvasElement }) => {
    const [panel] = canvasElement.querySelectorAll(`.${styles.phone}`);
    await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    // A heading that breaks inside a word would take two lines
    const names = canvas.getAllByRole('columnheader').slice(1);
    await expect(new Set(names.map((name) => name.getBoundingClientRect().top)).size).toBe(1);
  },
};
