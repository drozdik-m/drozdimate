import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { SegmentedControl, type SegmentedControlProps } from './SegmentedControl';

function Demo({ value: initial, onValueChange, ...props }: SegmentedControlProps<string>) {
  const [value, setValue] = useState(initial);
  return (
    <SegmentedControl
      {...props}
      value={value}
      onValueChange={(next) => {
        onValueChange(next);
        setValue(next);
      }}
    />
  );
}

const meta = {
  title: 'Components/SegmentedControl',
  component: Demo,
  tags: ['autodocs'],
  args: {
    label: 'Unit of effort',
    options: [
      { value: 'mh', label: 'MH', description: 'man-hours' },
      { value: 'md', label: 'MD', description: 'man-days' },
    ],
    value: 'mh',
    onValueChange: fn(),
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstChosen: Story = {};
export const SecondChosen: Story = { args: { value: 'md' } };

/** Tab leads to the choice, and the arrow keys change it */
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'MD (man-days)' })).toHaveFocus();
    await expect(canvas.getByRole('radio', { name: 'MD (man-days)' })).toBeChecked();
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const ThreeChoices: Story = {
  args: {
    label: 'Period',
    options: [
      { value: 'day', label: 'Day' },
      { value: 'week', label: 'Week' },
      { value: 'month', label: 'Month' },
    ],
    value: 'week',
  },
};

export const PhoneWidth: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
