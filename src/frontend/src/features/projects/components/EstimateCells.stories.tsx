import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent as user, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { WorkItemDemo } from './WorkItemDemo';
import { demoActions, demoItem } from './workItemDemoData';

// Shown in rows, whose grid the cells are part of
const empty = demoItem('Login');
const estimated = demoItem('Login', { estimate: [1, 2, 6] });

const meta = {
  title: 'Projects/EstimateCells',
  component: WorkItemDemo,
  decorators: [withRouter],
  args: { items: [estimated] },
} satisfies Meta<typeof WorkItemDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { width: 'phone', touch: true } as const;
const branch = (...items: ReturnType<typeof demoItem>[]) => [demoItem('Login'), ...items];

export const LeafEmpty: Story = { args: { items: [empty] } };
export const LeafEmptyPhone: Story = { args: { items: [empty], ...phone } };
export const LeafEstimated: Story = {};
export const LeafEstimatedPhone: Story = { args: phone };

/** Opening moves neither the row nor the numbers */
export const LeafOpen: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const below = () => canvasElement.querySelector('[data-work-item="Login"]')?.getBoundingClientRect();
    const cell = () => canvasElement.querySelector('[data-estimate="pessimistic"]')?.getBoundingClientRect();
    const before = [below(), cell()];
    await userEvent.click(canvas.getByRole('button', { name: /^Pessimistic of Login/ }));
    await expect(canvas.getByRole('textbox', { name: 'Pessimistic of Login' })).toHaveFocus();
    await expect([below(), cell()]).toEqual(before);
  },
};

/** The focus returns to the number that had it */
export const LeafAfterEscape: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Optimistic of Login/ }));
    await userEvent.keyboard('{Tab}9{Escape}');
    await expect(canvas.getByRole('button', { name: 'Most likely of Login: 2 man-hours' })).toHaveFocus();
  },
};

/** The inputs have labels, and "Done" and "Cancel" for keyboards without Enter and Escape */
export const LeafOpenPhone: Story = {
  args: phone,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Estimate Login: expected 2.5 man-hours' }));
    const optimistic = canvas.getByRole('textbox', { name: 'Optimistic of Login' });
    await expect(optimistic).toHaveFocus();
    await expect(optimistic).toHaveAttribute('inputmode', 'decimal');
    await expect(within(optimistic.closest('[role="cell"]') as HTMLElement).getByText('Optimistic')).toBeVisible();
    for (const name of ['Done with the estimate of Login', 'Cancel the estimate of Login']) {
      await expect(canvas.getByRole('button', { name }).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};

/** A press on "Cancel" must not store first, which leaving the inputs would do */
export const CancelStoresNothing: Story = {
  args: phone,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Estimate Login/ }));
    await userEvent.keyboard('5');
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel the estimate of Login' }));
    await expect(demoActions.onEstimate).not.toHaveBeenCalled();
    // Focus returns to what opened the inputs
    await expect(canvas.getByRole('button', { name: 'Estimate Login: expected 2.5 man-hours' })).toHaveFocus();
  },
};

const typeInto = async (canvasElement: HTMLElement, keys: string) => {
  await user.click(within(canvasElement).getByRole('button', { name: /^(Optimistic of|Estimate) Login/ }));
  await user.keyboard(keys);
};

export const LeafIncomplete: Story = {
  args: { items: [empty] },
  play: async ({ canvas, canvasElement }) => {
    await typeInto(canvasElement, '1{Tab}2{Enter}');
    await expect(canvas.getByText(/Enter the pessimistic effort too\./)).toBeVisible();
    await expect(canvas.getByRole('textbox', { name: 'Pessimistic of Login' })).toHaveFocus();
  },
};
export const LeafIncompletePhone: Story = { args: { items: [empty], ...phone }, play: LeafIncomplete.play };

export const LeafWrongOrder: Story = {
  args: { items: [empty] },
  play: async ({ canvas, canvasElement }) => {
    await typeInto(canvasElement, '5{Tab}3{Tab}8{Enter}');
    await expect(canvas.getByText(/The most likely effort must be between 5 and 8\./)).toBeVisible();
  },
};
export const LeafWrongOrderPhone: Story = { args: { items: [empty], ...phone }, play: LeafWrongOrder.play };

const notSaved = {
  Login: {
    typedEstimate: { optimistic: '2', mostLikely: '4', pessimistic: '9' },
    estimateFailure: { reason: 'unknown', message: 'The server could not be reached.' },
  },
} as const;
export const LeafNotSaved: Story = { args: { statuses: notSaved } };
export const LeafNotSavedPhone: Story = { args: { statuses: notSaved, ...phone } };

const changedElsewhere = {
  Login: { ...notSaved.Login, estimateFailure: { reason: 'changed', message: 'Someone changed this estimate.' } },
} as const;
export const LeafChangedBySomeoneElse: Story = { args: { statuses: changedElsewhere } };
export const LeafChangedBySomeoneElsePhone: Story = { args: { statuses: changedElsewhere, ...phone } };

export const LeafNotStoredYet: Story = { args: { items: [empty], statuses: { Login: { isNew: true, isSaving: true } } } };
export const LeafNotStoredYetPhone: Story = { args: { ...LeafNotStoredYet.args, ...phone } };

const sums = branch(demoItem('Fields', { parent: 'Login', estimate: [1, 2, 6] }), demoItem('Reset', { parent: 'Login', estimate: [2, 3, 5] }));
export const BranchSums: Story = { args: { items: sums } };
export const BranchSumsPhone: Story = { args: { items: sums, ...phone } };

const missing = [...sums, demoItem('Two factors', { parent: 'Login' })];
export const BranchMissing: Story = {
  args: { items: missing },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Expected of Login: sum 5.7 man-hours, 1 of 3 not estimated' }));
    await waitFor(() => expect(screen.getByText('1 of 3 not estimated.')).toBeVisible());
  },
};
export const BranchMissingPhone: Story = { args: { items: missing, ...phone } };

const kept = [demoItem('Login', { estimate: [32, 48, 112] }), ...sums.slice(1)];
export const BranchKept: Story = { args: { items: kept } };
export const BranchKeptPhone: Story = { args: { items: kept, ...phone } };

const both = [demoItem('Login', { estimate: [32, 48, 112] }), ...missing.slice(1)];
export const BranchMissingAndKept: Story = { args: { items: both } };
export const BranchMissingAndKeptPhone: Story = { args: { items: both, ...phone } };

const nothing = branch(demoItem('Fields', { parent: 'Login' }), demoItem('Reset', { parent: 'Login' }));
export const BranchNothingEstimated: Story = { args: { items: nothing } };
export const BranchNothingEstimatedPhone: Story = { args: { items: nothing, ...phone } };

/** Above any real project: a thousand leaves of 1,000 man-hours are the most there can be */
const large = branch(...Array.from({ length: 12 }, (_, index) => demoItem(`Part ${index + 1}`, { parent: 'Login', estimate: [999.75, 999.75, 1000] })));
export const BranchTenThousandAndMore: Story = {
  args: { items: large, collapsed: ['Login'] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('11,997')).not.toHaveLength(0);
  },
};
export const BranchTenThousandAndMorePhone: Story = { args: { items: large, collapsed: ['Login'], ...phone } };
