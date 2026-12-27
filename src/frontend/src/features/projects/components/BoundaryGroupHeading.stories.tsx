import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { BoundaryGroupHeading } from './BoundaryGroupHeading';
import { BoundaryGroups } from './BoundaryGroups';

const meta = {
  title: 'Projects/BoundaryGroupHeading',
  component: BoundaryGroupHeading,
  decorators: [
    // The list sets the sizes
    (Story) => (
      <BoundaryGroups groups={[]} onMove={() => undefined}>
        <Story />
      </BoundaryGroups>
    ),
  ],
  args: { type: 'constraint', count: 12, collapsed: false, onToggle: fn(), onAdd: fn() },
} satisfies Meta<typeof BoundaryGroupHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {};
export const Collapsed: Story = { args: { type: 'exclusion', collapsed: true } };
export const Empty: Story = { args: { type: 'assumption', count: 0 } };
export const Phone: Story = { args: { type: 'assumption', count: 1 }, globals: { viewport: { value: 'mobile1', isRotated: false } } };
