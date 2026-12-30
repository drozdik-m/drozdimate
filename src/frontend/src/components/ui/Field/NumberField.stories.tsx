import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import styles from './Field.stories.module.scss';
import { NumberField, type NumberFieldProps } from './NumberField';

// The stories own the value, as a form does
function Controlled({ value: initial, ...args }: NumberFieldProps) {
  const [value, setValue] = useState(initial);
  return <NumberField {...args} value={value} onValueChange={setValue} />;
}

const meta = {
  title: 'Components/NumberField',
  component: NumberField,
  tags: ['autodocs'],
  args: { label: 'Share', min: 0, max: 100, value: '15', onValueChange: () => {} },
  render: (args) => <Controlled {...args} />,
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { label: 'Quantity', value: '3' },
};

export const WithSuffix: Story = {
  args: { suffix: '%', description: 'A whole number from 0 to 100.' },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Share (%)' });
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect(input).toHaveValue('17');
    await userEvent.click(canvas.getByRole('button', { name: 'Decrease Share' }));
    await expect(input).toHaveValue('16');
  },
};

export const Focused: Story = {
  args: { suffix: '%' },
  play: async ({ canvas }) => {
    canvas.getByRole('textbox', { name: 'Share (%)' }).focus();
  },
};

export const Error: Story = {
  args: { suffix: '%', value: '101', error: 'An area share must be a whole number from 0 to 100.' },
};

const refused = 'An area share must be a whole number from 0 to 100.';

/** The text stays as typed. Before, some browsers read it as 25 */
export const DecimalComma: Story = {
  args: { suffix: '%', value: '2,5', error: refused },
  play: async ({ canvas, userEvent }) => {
    // No whole number, so there is nothing to step from
    await userEvent.click(canvas.getByRole('button', { name: 'Increase Share' }));
    await expect(canvas.getByRole('textbox', { name: 'Share (%)' })).toHaveValue('2,5');
  },
};

/** 1000 would be refused too, so the usual message follows */
export const Separators: Story = {
  args: { suffix: '%', value: '1,000', error: refused },
};

/** In a field that would accept the number, the message says how to type it */
export const SeparatorsWithinTheLimits: Story = {
  args: { label: 'Quantity', max: 5000, value: '1,000', error: 'Type the number without separators: 1000.' },
};

export const Empty: Story = {
  args: { suffix: '%', value: '', error: 'Enter a share from 0 to 100.' },
};

export const Disabled: Story = {
  args: { suffix: '%', disabled: true },
};

export const MinReached: Story = {
  args: { suffix: '%', value: '0' },
};

export const MaxReached: Story = {
  args: { suffix: '%', value: '100' },
};
