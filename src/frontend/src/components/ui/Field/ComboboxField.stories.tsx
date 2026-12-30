import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { ComboboxField, type ComboboxFieldProps, type ComboboxOption } from './ComboboxField';
import styles from './Field.stories.module.scss';

// The stories own the value, as a form does
function Controlled({ value: initial, ...args }: ComboboxFieldProps) {
  const [value, setValue] = useState(initial);
  return <ComboboxField {...args} value={value} onValueChange={setValue} />;
}

const items: ComboboxOption[] = [
  { value: 'gateway', label: 'Payment gateway', context: 'Integrations' },
  { value: 'refunds', label: 'Refunds', context: 'Integrations › Payment gateway' },
  { value: 'invoices', label: 'Invoices as PDF', context: 'Backend › Billing' },
  { value: 'login', label: 'Login', context: 'Frontend' },
  { value: 'prices', label: 'Přehled plateb', context: 'Frontend › Account' },
];

const boundaries: ComboboxOption[] = [
  { value: 'eu', label: 'All data stays in the European Union.', group: 'Constraints' },
  { value: 'season', label: 'The portal has to be live before the heating season starts.', group: 'Constraints' },
  { value: 'same', label: 'The payment gateway stays the same during the project.', group: 'Assumptions' },
  { value: 'mobile', label: 'No mobile app. The website works on phones.', group: 'Exclusions' },
];

const thousand: ComboboxOption[] = Array.from({ length: 1000 }, (_, index) => ({
  value: String(index),
  label: `Work item ${index + 1}`,
  context: `Area ${(index % 5) + 1} › Parent ${(index % 40) + 1}`,
}));

const meta = {
  title: 'Components/ComboboxField',
  component: Controlled,
  tags: ['autodocs'],
  args: { label: 'Work item', options: items, value: null, onValueChange: () => {}, unknownLabel: 'Linked work item', removeLabel: 'Remove link' },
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
type Play = NonNullable<Story['play']>;

const listOf = async (canvasElement: HTMLElement) => {
  const list = await within(canvasElement.ownerDocument.body).findByRole('listbox');
  await waitFor(() => expect(list).toBeVisible());
  return list;
};

const type =
  (text: string, names: string[]): Play =>
  async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await userEvent.keyboard(text);
    const list = await listOf(canvasElement);
    await waitFor(() => expect(within(list).getAllByRole('option').map((option) => option.textContent)).toEqual(names));
  };

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Work item' }));
    await expect(within(await listOf(canvasElement)).getAllByRole('option')).toHaveLength(5);
  },
};

/** Any part of the name, without its accents */
export const Filtered: Story = { play: type('prehled', ['Přehled plateb Frontend › Account']) };

export const NoMatch: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await userEvent.keyboard('warehouse');
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).getByText('Nothing matches.')).toBeVisible());
  },
};

export const Groups: Story = {
  args: { label: 'Boundary', options: boundaries, unknownLabel: 'Linked boundary' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await expect(within(await listOf(canvasElement)).getAllByRole('group')).toHaveLength(3);
  },
};

export const ThousandOptions: Story = {
  args: { options: thousand },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await expect(within(await listOf(canvasElement)).getAllByRole('option')).toHaveLength(50);
    await expect(within(canvasElement.ownerDocument.body).getByText(/50 of 1,000 shown/)).toBeVisible();
    await userEvent.keyboard('item 777');
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).getAllByRole('option')).toHaveLength(1));
  },
};

/** Text that was typed but not chosen gives way to the choice */
export const Chosen: Story = {
  args: { value: 'invoices' },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('combobox');
    await userEvent.click(input);
    await userEvent.keyboard('some');
    await userEvent.tab();
    await waitFor(() => expect(input).toHaveValue('Invoices as PDF'));
  },
};

const long = 'Migration of accounts, roles and permissions between both systems, with a report of everything that could not be moved';

export const LongNames: Story = {
  args: { options: [...items, { value: 'long', label: long, context: `Backend › ${long}` }, { value: 'word', label: 'Requirements_v2_final_'.repeat(4) }] },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    const list = await listOf(canvasElement);
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  },
};

/** The end of a long name is cut off while the field is closed */
export const LongNameChosen: Story = { args: { ...LongNames.args, value: 'long' } };

/** Its name is not loaded, or it does not exist any more */
export const Unknown: Story = { args: { value: 'not-loaded' } };

export const Error: Story = { args: { error: 'The work item no longer exists.', description: 'What the risk would hit.' } };

export const Disabled: Story = { args: { value: 'login', disabled: true } };

export const PhoneWidth: Story = { ...LongNames, globals: { viewport: { value: 'mobile1', isRotated: false } } };
