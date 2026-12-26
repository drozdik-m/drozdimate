import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import styles from './Field.stories.module.scss';
import { RadioGroupField, type RadioGroupFieldProps } from './RadioGroupField';

// The stories own the value, as a form does
function Controlled({ value: initial, ...args }: RadioGroupFieldProps<number>) {
  const [value, setValue] = useState<number | null>(initial);
  return <RadioGroupField {...args} value={value} onValueChange={setValue} />;
}

const meta = {
  title: 'Components/RadioGroupField',
  component: Controlled,
  tags: ['autodocs'],
  args: {
    label: 'Range confidence',
    options: [50, 80, 90, 95].map((value) => ({ value, label: `${value} %` })),
    value: 80,
    onValueChange: () => {},
  },
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Chosen: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('radio', { name: '80 %' })).toBeChecked();
    await userEvent.click(canvas.getByText('95 %'));
    await expect(canvas.getByRole('radio', { name: '95 %' })).toBeChecked();
    await expect(canvas.getByRole('radio', { name: '80 %' })).not.toBeChecked();
  },
};

export const NothingChosen: Story = { args: { value: null } };

/** One stop for Tab; the arrow keys choose */
export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: '80 %' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: '90 %' })).toHaveFocus();
    await expect(canvas.getByRole('radio', { name: '90 %' })).toBeChecked();
  },
};

export const WithDescription: Story = {
  args: { description: 'How sure you want to be that the actual effort ends inside the range.' },
};

export const Error: Story = {
  args: { value: null, required: true, error: 'Choose how sure the range should be.' },
};

export const Disabled: Story = { args: { disabled: true } };

export const PhoneWidth: Story = {
  args: {
    description: 'How sure you want to be that the actual effort ends inside the range.',
    options: [
      { value: 50, label: 'Half of the time' },
      { value: 80, label: 'Eight times out of ten' },
      { value: 95, label: 'Practically always, whatever the range costs' },
    ],
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
