import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { WorkItemAreaHeading } from './WorkItemAreaHeading';

const meta = {
  title: 'Projects/WorkItemAreaHeading',
  component: WorkItemAreaHeading,
  args: { name: 'Analysis', count: 12, collapsed: false, onToggle: fn(), onAdd: fn() },
} satisfies Meta<typeof WorkItemAreaHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {};
export const Collapsed: Story = { args: { collapsed: true } };
export const NoItems: Story = { args: { count: 0 } };
export const LongName: Story = { args: { name: 'Integration with the accounting system of the client and its partners (phase 2), including the yearly export' } };
