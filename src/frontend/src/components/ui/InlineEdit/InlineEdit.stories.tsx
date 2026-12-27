import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { InlineEdit, type InlineEditProps } from './InlineEdit';
import styles from './InlineEdit.stories.module.scss';

function Demo({ value: initial, onCommit, ...props }: InlineEditProps) {
  const [value, setValue] = useState(initial);
  return (
    <InlineEdit
      {...props}
      value={value}
      onCommit={(next) => {
        onCommit(next);
        setValue(next);
      }}
    />
  );
}

const meta = {
  title: 'Components/InlineEdit',
  component: InlineEdit,
  tags: ['autodocs'],
  args: { value: 'Login form', label: 'Name of Login form', onCommit: fn() },
  render: (args) => <Demo {...args} />,
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof InlineEdit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Hover: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button'));
  },
};

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button')).toHaveFocus();
  },
};

/** The input takes exactly the place of the text */
export const Editing: Story = {
  play: async ({ canvas, userEvent }) => {
    const text = canvas.getByRole('button');
    const before = text.getBoundingClientRect();
    const font = getComputedStyle(text).font;
    await userEvent.click(text);

    const input = canvas.getByRole('textbox');
    const after = input.getBoundingClientRect();
    await expect([after.x, after.y, after.width, after.height]).toEqual([before.x, before.y, before.width, before.height]);
    await expect(getComputedStyle(input).font).toBe(font);
  },
};

export const Invalid: Story = {
  args: { validate: () => 'A work item name cannot be longer than 200 characters. This one is 3 too long.' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await userEvent.keyboard('Something else{Enter}');
    await expect(canvas.getByRole('textbox')).toBeInvalid();
  },
};

export const NotSaved: Story = { args: { invalid: true } };

export const Truncated: Story = {
  args: { value: 'Login form with a password that can be shown and a link to reset it' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button'));
    const tooltip = await within(canvasElement.ownerDocument.body).findByRole('tooltip', undefined, { timeout: 3000 });
    await waitFor(() => expect(tooltip).toBeVisible());
    await expect(tooltip).toHaveTextContent('a link to reset it');
  },
};

const longText = 'The client supplies all texts and translations before the work on each language starts, checked by a native speaker. '.repeat(5).slice(0, 500);

/** The row keeps its height when the text is opened and closed */
export const WrappedAtPhoneWidth: Story = {
  args: { value: longText, label: 'Text of the boundary', wrap: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const WrappedAndEditedAtPhoneWidth: Story = {
  ...WrappedAtPhoneWidth,
  play: async ({ canvas, userEvent }) => {
    const text = canvas.getByRole('button');
    const before = text.getBoundingClientRect();
    await userEvent.click(text);

    const input = canvas.getByRole('textbox');
    const after = input.getBoundingClientRect();
    await expect([after.x, after.y, after.width, after.height]).toEqual([before.x, before.y, before.width, before.height]);
    await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight);

    // It grows with the text
    await userEvent.keyboard('{End} And one more sentence that needs a line of its own.');
    await expect(input.getBoundingClientRect().height).toBeGreaterThan(before.height);
    await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight);
    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByRole('button').getBoundingClientRect().height).toBe(before.height);
  },
};

/** A text of one line has the same height with and without `wrap` */
export const WrappedOneLine: Story = {
  args: { wrap: true },
  render: (args) => (
    <>
      <Demo {...args} />
      <Demo {...args} wrap={false} />
    </>
  ),
  play: async ({ canvas }) => {
    const [wrapped, plain] = canvas.getAllByRole('button').map((button) => button.getBoundingClientRect().height);
    await expect(wrapped).toBe(plain);
  },
};

export const WrappedLongAddress: Story = {
  args: { value: `https://example.com/${'a-very-long-address'.repeat(8)}`, wrap: true },
  play: async ({ canvas }) => {
    const text = canvas.getByRole('button');
    await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
  },
};

export const WrappedTooLong: Story = {
  args: { value: longText, label: 'Text of the boundary', wrap: true, validate: () => '12 characters too long. A boundary can have at most 500.' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await userEvent.keyboard('{End}{Shift>}{Enter}{/Shift}');
    await userEvent.keyboard(' and more{Enter}');
    await expect(canvas.getByRole('textbox')).toBeInvalid();
  },
};

export const Disabled: Story = { args: { disabled: true } };
