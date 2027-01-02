import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, screen, waitFor } from 'storybook/test';
import { choicesOf, demoVariants, tenVariants, thirtyModuleItems } from './variantDemoData';
import { VariantSwitch, type VariantSwitchProps } from './VariantSwitch';

// Keeps the choice, as the provider of the pages does
function Demo({ choices, onChoose }: VariantSwitchProps) {
  const [chosenId, setChosenId] = useState(choices.state === 'loaded' ? choices.chosenId : null);
  return (
    <VariantSwitch
      choices={choices.state === 'loaded' ? { ...choices, chosenId } : choices}
      onChoose={(id) => {
        setChosenId(id);
        onChoose(id);
      }}
    />
  );
}

const meta = {
  title: 'Projects/Variants/VariantSwitch',
  component: Demo,
  args: { choices: { state: 'loaded', ...choicesOf(demoVariants), chosenId: 'basic', moduleNames: ['Meter photos'] }, onChoose: fn() },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BasicPortal: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Variant' }));
    await userEvent.click(await screen.findByRole('option', { name: 'All work' }));
    await expect(args.onChoose).toHaveBeenCalledWith(null);
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    await expect(canvas.getByRole('combobox', { name: 'Variant' })).toHaveTextContent('All work');
  },
};
export const AllWork: Story = { args: { choices: { state: 'loaded', ...choicesOf(demoVariants), chosenId: null, moduleNames: [] } } };

/** "All work" is always the last choice */
export const TenVariantsOpen: Story = {
  args: { choices: { state: 'loaded', ...choicesOf(tenVariants), chosenId: 'v1', moduleNames: ['Meter photos'] } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Variant' }));
    const options = await screen.findAllByRole('option');
    await expect(options).toHaveLength(11);
    await expect(options[10]).toHaveAccessibleName('All work');
  },
};

export const InfoOpen: Story = {
  args: { choices: { state: 'loaded', ...choicesOf(demoVariants), chosenId: 'standard', moduleNames: ['Meter photos', 'Online payments'] } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About the chosen variant' }));
    await expect(await screen.findByRole('dialog', { name: 'About the chosen variant' })).toHaveTextContent(
      'Contains Meter photos, Online payments and all work without a module. All numbers on this page are of this choice.',
    );
  },
};

/** From the seventh module on, the last dots become a number */
export const ThirtyModulesOpen: Story = {
  args: {
    choices: {
      state: 'loaded',
      ...choicesOf(
        demoVariants.map((variant, index) => ({ ...variant, moduleIds: thirtyModuleItems.slice(0, 5 + index).map(({ id }) => id) })),
        thirtyModuleItems,
      ),
      chosenId: null,
      moduleNames: [],
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Variant' }));
    await expect(await screen.findByRole('option', { name: 'All work' })).toHaveTextContent('+25');
  },
};

const longName = {
  state: 'loaded',
  variants: [{ id: 'long', name: 'Portal for households, companies and their accountants, 2027', colors: ['violet', 'teal'] }],
  allColors: ['violet', 'teal'],
  chosenId: 'long',
  moduleNames: [],
} as const;
export const LongName: Story = { args: { choices: longName } };
export const PhoneWidth: Story = { args: { choices: longName }, globals: { viewport: { value: 'mobile1', isRotated: false } } };
export const Loading: Story = { args: { choices: { state: 'loading' } } };
export const Failed: Story = { args: { choices: { state: 'failed', onRetry: fn(), retrying: false } } };
