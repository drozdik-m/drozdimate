import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { ReportBar } from './ReportBar';

const meta = {
  title: 'Projects/Report/ReportBar',
  component: ReportBar,
  decorators: [withRouter],
  args: { projectId: 'demo', state: { kind: 'ready' }, onPrint: fn() },
} satisfies Meta<typeof ReportBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {};

/** Printing now would leave out documents */
export const PreparingDocuments: Story = {
  args: { state: { kind: 'preparing', documentNumber: 3, documentCount: 8 } },
  play: async ({ args, canvas, userEvent }) => {
    const print = canvas.getByRole('button', { name: 'Print or save as PDF' });
    await userEvent.tab();
    await userEvent.tab();
    await expect(print).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onPrint).not.toHaveBeenCalled();
  },
};

export const SomeChangesNotStored: Story = { args: { isChangeMissing: true } };
export const Loading: Story = { args: { state: { kind: 'loading' } } };
export const Failed: Story = { args: { state: { kind: 'failed', onRetry: fn(), retrying: false } } };
export const NothingToExport: Story = { args: { state: { kind: 'empty' } } };

export const PhoneWidth: Story = {
  args: { state: { kind: 'preparing', documentNumber: 3, documentCount: 8 }, isChangeMissing: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
