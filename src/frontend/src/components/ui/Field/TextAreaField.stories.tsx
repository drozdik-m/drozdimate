import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import styles from './Field.stories.module.scss';
import { TextAreaField, type TextAreaFieldProps } from './TextAreaField';

const longMarkdown = Array.from(
  { length: 30 },
  (_, index) => `## Section ${index + 1}\n\nBeds along the south fence, paths of gravel, a bench under the pear tree.\n`,
).join('\n');

// The stories own the value, as a form does
function Controlled({ value: initial, ...args }: TextAreaFieldProps) {
  const [value, setValue] = useState(initial);
  return <TextAreaField {...args} value={value} onValueChange={(next) => setValue(String(next))} />;
}

const meta = {
  title: 'Components/TextAreaField',
  component: TextAreaField,
  tags: ['autodocs'],
  args: { label: 'Description', value: '', maxLength: 50_000, monospace: true },
  render: (args) => <Controlled {...args} />,
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextAreaField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { description: 'Markdown: # heading, **bold**, - list item.' },
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole('textbox', { name: 'Description' });
    await userEvent.click(box);
    await userEvent.keyboard('# Plan{Enter}{Enter}- beds');
    await expect(box).toHaveValue('# Plan\n\n- beds');
    await expect(canvas.getByText('14 / 50,000 characters')).toBeVisible();
  },
};

export const LongText: Story = {
  args: { value: longMarkdown },
};

/** The page scrolls, not the box */
export const UnlimitedHeight: Story = {
  args: { value: longMarkdown, unlimitedHeight: true },
  play: async ({ canvas }) => {
    const box = canvas.getByRole('textbox', { name: 'Description' });
    await expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight + 1);
    await expect(box.clientHeight).toBeGreaterThan(window.innerHeight);
  },
};

export const NearLimit: Story = {
  args: { value: 'd'.repeat(46_000) },
};

export const OverLimit: Story = {
  args: {
    value: 'd'.repeat(50_250),
    error: 'This text cannot be longer than 50,000 characters.',
  },
};

export const Disabled: Story = {
  args: { value: '# Plan\n\n- beds', disabled: true },
};

export const ProportionalFont: Story = {
  args: { label: 'Notes', monospace: false, maxLength: undefined, value: 'Plain notes in the body font.' },
};
