import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import type { WorkItem } from '../api';
import { workItemDescriptionMaxLength } from '../limits';
import { WorkItemDescriptionPanel } from './WorkItemDescriptionPanel';
import { WorkItemTree } from './WorkItemTree';

const form: WorkItem = {
  id: 'form',
  areaId: 'area',
  parentWorkItemId: null,
  name: 'Form',
  description: '',
  version: 'v1',
  estimate: null,
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
};
const filled = { ...form, description: 'Two fields and a button.\n\nThe password can be shown.' };

const meta = {
  title: 'Projects/WorkItemDescriptionPanel',
  component: WorkItemDescriptionPanel,
  args: {
    item: filled,
    level: 2,
    onStore: fn(),
    onClose: fn(),
    onDraftChange: fn(),
    actions: { onRetry: fn(), onDiscard: fn(), onLoadLatest: fn() },
  },
  decorators: [
    (Story) => (
      <WorkItemTree groups={[]} maxDepth={8} onMove={fn()}>
        <Story />
      </WorkItemTree>
    ),
  ],
} satisfies Meta<typeof WorkItemDescriptionPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { item: form },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};

export const Filled: Story = {};

/** Grows to 12 lines, then scrolls */
export const LongText: Story = {
  args: { item: { ...form, description: Array.from({ length: 40 }, (_, index) => `Line ${index + 1}`).join('\n') } },
  play: async ({ canvas }) => {
    const box = canvas.getByRole('textbox');
    await expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
  },
};

export const OverTheLimit: Story = {
  args: { item: { ...form, description: 'd'.repeat(workItemDescriptionMaxLength + 12) } },
};

export const Failed: Story = {
  args: { failure: { reason: 'unknown', message: 'The server gave no clear answer.' } },
};

export const Conflict: Story = {
  args: { failure: { reason: 'changed', message: 'Someone changed this item after you opened it, so your change was not saved.' } },
};
