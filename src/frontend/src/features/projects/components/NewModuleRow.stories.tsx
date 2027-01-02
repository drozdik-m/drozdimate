import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { ModuleRows } from './ModuleRows';
import { NewModuleRow } from './NewModuleRow';
import { demoModuleItems, thirtyModuleItems } from './variantDemoData';

const meta = {
  title: 'Projects/Variants/NewModuleRow',
  component: NewModuleRow,
  args: { names: demoModuleItems.map(({ text }) => text), onAdd: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <ModuleRows groups={[]} onMove={fn()}>
        <Story />
      </ModuleRows>
    ),
  ],
} satisfies Meta<typeof NewModuleRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('textbox', { name: 'New module' })).toHaveFocus();
    await userEvent.keyboard('Reports{Enter}');
    await expect(args.onAdd).toHaveBeenCalledWith(['Reports'], []);
    await expect(canvas.getByRole('textbox')).toHaveValue('');
  },
};

export const NameTaken: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox'), 'online payments{Enter}');
    await expect(canvas.getByRole('alert')).toBeVisible();
    await expect(args.onAdd).not.toHaveBeenCalled();
  },
};

/** The name stays typed */
export const AtTheLimit: Story = {
  args: { names: thirtyModuleItems.map(({ text }) => text) },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox'), 'One more{Enter}');
    await expect(canvas.getByRole('alert')).toHaveTextContent('A project can have at most 30 modules.');
    await expect(args.onAdd).not.toHaveBeenCalled();
  },
};

export const PhoneWidth: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
