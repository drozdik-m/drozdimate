import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { EffortUnitSwitch } from './EffortUnitSwitch';

const meta = {
  title: 'Projects/Summary/EffortUnitSwitch',
  component: EffortUnitSwitch,
  args: { unit: 'mh', onUnitChange: fn() },
} satisfies Meta<typeof EffortUnitSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ManHours: Story = {};
export const ManDays: Story = { args: { unit: 'md' } };
export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
