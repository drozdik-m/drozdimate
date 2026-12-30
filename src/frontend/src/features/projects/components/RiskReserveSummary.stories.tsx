import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { reserveNote } from '../risks/riskTexts';
import { EffortSummary } from './EffortSummary';
import { RiskReserveSummary, type RiskReserveSummaryProps } from './RiskReserveSummary';
import styles from './RiskReserveSummary.stories.module.scss';

interface DemoProps extends RiskReserveSummaryProps {
  /** The total of the project is left out without work items */
  workItems?: 'estimated' | 'notEstimated' | 'none';
}

function Demo({ workItems = 'estimated', ...props }: DemoProps) {
  return (
    <div className={styles.Totals}>
      {workItems !== 'none' && (
        <EffortSummary
          kind="project"
          name="the project"
          leafCount={100}
          missingCount={workItems === 'estimated' ? 0 : 100}
          expected={2529}
          range={{ low: 2179, high: 2879 }}
          confidence={80}
        />
      )}
      <RiskReserveSummary {...props} />
    </div>
  );
}

const meta = {
  title: 'Projects/RiskReserveSummary',
  component: Demo,
  decorators: [withRouter],
  args: {
    reserve: { state: 'loaded', effort: 404.64, riskCount: 11, notRatedCount: 0, withoutImpactCount: 0 },
    note: reserveNote('demo'),
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllRated: Story = {};

/** As on the Summary */
export const WithPercentage: Story = {
  args: { workItems: 'none', share: 16, reserve: { state: 'loaded', effort: 404.64, riskCount: 11, notRatedCount: 2, withoutImpactCount: 0 } },
};

export const WithPercentageInManDays: Story = { args: { ...WithPercentage.args, unit: 'md' } };

export const WithPercentageOnAPhone: Story = {
  args: WithPercentage.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const SomeNotRated: Story = {
  args: { reserve: { state: 'loaded', effort: 404.64, riskCount: 11, notRatedCount: 2, withoutImpactCount: 0 } },
};

/** Risks with an impact of their own count all the same */
export const NothingEstimated: Story = {
  args: { workItems: 'notEstimated', reserve: { state: 'loaded', effort: 48, riskCount: 11, notRatedCount: 2, withoutImpactCount: 3 } },
};

export const NoWorkItems: Story = {
  args: { workItems: 'none', reserve: { state: 'loaded', effort: 48, riskCount: 1, notRatedCount: 0, withoutImpactCount: 0 } },
};

export const NothingRated: Story = {
  args: { reserve: { state: 'loaded', effort: null, riskCount: 3, notRatedCount: 3, withoutImpactCount: 0 } },
};

export const RatedButNothingEstimated: Story = {
  args: { workItems: 'notEstimated', reserve: { state: 'loaded', effort: null, riskCount: 3, notRatedCount: 1, withoutImpactCount: 2 } },
};

export const Loading: Story = { args: { workItems: 'none', reserve: { state: 'loading' } } };
export const Failed: Story = { args: { workItems: 'none', reserve: { state: 'failed', onRetry: fn(), retrying: false } } };

export const PhoneWidth: Story = {
  args: { reserve: { state: 'loaded', effort: 48, riskCount: 11, notRatedCount: 2, withoutImpactCount: 3 } },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About the risk reserve' }));
    const note = await screen.findByRole('dialog', { name: 'About the risk reserve' });
    await waitFor(() => expect(within(note).getByRole('link', { name: 'How risks are rated' })).toBeVisible());
  },
};
