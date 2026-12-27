import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import styles from './Field.stories.module.scss';
import { SelectField, type SelectFieldProps, type SelectOption } from './SelectField';

// The stories own the value, as a form does
function Controlled({ value: initial, ...args }: SelectFieldProps<string>) {
  const [value, setValue] = useState<string | null>(initial);
  return <SelectField {...args} value={value} onValueChange={setValue} />;
}

const documents: SelectOption<string>[] = [
  { value: null, label: 'No source' },
  { value: 'brief', label: 'Project brief' },
  { value: 'old', label: 'Meeting notes of March', mark: 'Outdated' },
  { value: 'requirements', label: 'Requirements' },
];

const meta = {
  title: 'Components/SelectField',
  component: Controlled,
  tags: ['autodocs'],
  args: { label: 'Source', options: documents, value: null, onValueChange: () => {} },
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

const open: NonNullable<Story['play']> = async ({ canvas, canvasElement, userEvent }) => {
  await userEvent.click(canvas.getByRole('combobox'));
  const list = await within(canvasElement.ownerDocument.body).findByRole('listbox');
  await waitFor(() => expect(list).toBeVisible());
};

export const Closed: Story = {};

export const Open: Story = { play: open };

export const Chosen: Story = {
  args: { value: 'brief' },
  play: async (context) => {
    const { canvas, canvasElement, userEvent } = context;
    await expect(canvas.getByRole('combobox', { name: 'Source' })).toHaveTextContent('Project brief');
    await open(context);
    await userEvent.click(within(canvasElement.ownerDocument.body).getByRole('option', { name: 'Requirements' }));
    await expect(canvas.getByRole('combobox', { name: 'Source' })).toHaveTextContent('Requirements');
  },
};

export const WithMarks: Story = { args: { value: 'old' }, play: open };

export const FiftyOptions: Story = {
  args: {
    value: '30',
    options: Array.from({ length: 50 }, (_, index) => ({ value: String(index + 1), label: `Document ${index + 1}` })),
  },
  play: open,
};

const longName = 'Notes from the workshop about the migration of accounts, roles and permissions between both systems';

export const LongNames: Story = {
  args: {
    value: 'long',
    options: [...documents, { value: 'long', label: longName, mark: 'Outdated' }, { value: 'word', label: 'Requirements_v2_final_'.repeat(4) }],
  },
  play: open,
};

export const NothingChosen: Story = { args: { options: documents.slice(1), placeholder: 'Choose a document' } };

export const Disabled: Story = { args: { value: 'brief', disabled: true } };

export const Error: Story = { args: { error: 'The document no longer exists.', description: 'Where the statement comes from.' } };

export const PhoneWidth: Story = { ...LongNames, globals: { viewport: { value: 'mobile1', isRotated: false } } };
