import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Field } from './Field';
import styles from './Field.stories.module.scss';
import { Input } from './Input';
import { TextField } from './TextField';

const meta = {
  title: 'Components/Field',
  component: TextField,
  tags: ['autodocs'],
  args: { label: 'Email', placeholder: 'you@example.com' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Email' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.keyboard('žofie@example.com');
    await expect(input).toHaveValue('žofie@example.com');
    await userEvent.tab();
    await expect(input).not.toHaveFocus();
  },
};

export const WithDescription: Story = {
  args: { description: 'We only use it for sign-in and receipts.' },
};

export const Required: Story = {
  args: { required: true, description: 'Required fields carry an asterisk.' },
};

export const Invalid: Story = {
  args: { defaultValue: 'zofie@', error: 'Enter an email address like name@example.com.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'zofie@example.com' },
};

export const Sizes: Story = {
  render: (args) => (
    <>
      <TextField {...args} size="sm" label="Small" />
      <TextField {...args} size="md" label="Medium" />
      <TextField {...args} size="lg" label="Large" />
    </>
  ),
};

export const LongLabelAndError: Story = {
  args: {
    label: 'The email address where we send invoices, payment reminders and the yearly tax summary',
    defaultValue: 'accounts',
    error:
      'This does not look like an email address. Check that it has an @ and a domain such as example.com, then try again.',
    required: true,
  },
};

// The compound parts, for layouts TextField does not cover, plus a standalone Input
export const Composed: Story = {
  render: () => (
    <>
      <Field.Root>
        <Field.Label required>Username</Field.Label>
        <Field.Control required placeholder="zofie" size="lg" />
        <Field.Description>Letters and numbers only. Shown on your profile.</Field.Description>
        <Field.Error match="valueMissing">Choose a username.</Field.Error>
      </Field.Root>
      <Input aria-label="Search projects" placeholder="Search projects" />
    </>
  ),
};
