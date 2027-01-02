import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ModuleDemo } from './ModuleDemo';
import { demoModule, demoModuleActions, demoModuleItems, moduleNumbers, thirtyModuleItems } from './variantDemoData';

const numbers = {
  photos: moduleNumbers({ notEstimatedCount: 1 }),
  payments: moduleNumbers({ effort: 212, workItemCount: 9, riskCount: 2, boundaryCount: 0 }),
  'bank-identity': moduleNumbers({ effort: null, workItemCount: 0, riskCount: 0, boundaryCount: 0 }),
};
const variantCounts = { photos: 2, payments: 1, 'bank-identity': 0 };

const meta = {
  title: 'Projects/Variants/ModuleRow',
  component: ModuleDemo,
  args: { modules: demoModuleItems, numbers, variantCounts },
} satisfies Meta<typeof ModuleDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The third module has no description, no effort and is in no variant */
export const Modules: Story = {};
export const ManDays: Story = { args: { unit: 'md' } };
export const WithoutVariants: Story = { args: { variantCounts: undefined } };

/** The lists of work items, risks or boundaries are not there yet */
export const NumbersNotKnown: Story = { args: { numbers: {} } };

/** The hint says that the client reads the description, and each color has a name */
export const DetailsOpen: Story = {
  args: { detailsOf: 'photos' },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('textbox', { name: /^Description \(optional\)/ })).toHaveAccessibleDescription(/reads as an exclusion/);
    await userEvent.click(canvas.getByRole('radio', { name: 'Teal' }));
    await expect(canvas.getByRole('radio', { name: 'Teal' })).toBeChecked();
  },
};

export const RenameToTakenName: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Online payments' }));
    const input = canvas.getByRole('textbox', { name: 'Name of Online payments' });
    await userEvent.clear(input);
    await userEvent.type(input, 'meter photos{Enter}');
    await expect(canvas.getByRole('alert')).toBeVisible();
    await expect(demoModuleActions.onChangeText).not.toHaveBeenCalled();
  },
};

export const States: Story = {
  args: {
    modules: [
      ...demoModuleItems.slice(0, 1),
      demoModule('new', { text: 'Just added', color: 'cyan' }),
      demoModule('failed', { text: 'Could not be stored', color: 'teal' }),
      demoModule('changed', { text: 'Changed by someone else', color: 'olive' }),
      demoModule('gone', { text: 'Deleted by someone else', color: 'orange' }),
    ],
    statuses: {
      photos: { isSaving: true },
      new: { isNew: true, isSaving: true },
      failed: { textFailure: { reason: 'unknown', message: 'The server could not be reached.' } },
      changed: { textFailure: { reason: 'changed', message: 'Someone else changed this module meanwhile.' } },
      gone: { isGone: true, textFailure: { reason: 'missing', message: 'Someone else deleted this module.' } },
    },
  },
};

const longName = 'Online payments by card, bank transfer and wallet of the phone'.slice(0, 60);
const wide = {
  modules: [demoModule('long', { text: longName, description: 'x' }), ...demoModuleItems.slice(1)],
  numbers: { ...numbers, long: moduleNumbers({ effort: 1_000_000, notEstimatedCount: 120, workItemCount: 1000, riskCount: 500, boundaryCount: 500 }) },
  variantCounts: { ...variantCounts, long: 10 },
};
export const LongNameAndNumbers: Story = { args: wide };
export const TabletWidth: Story = { args: { ...wide, width: 'tablet' } };
export const Touch: Story = { args: { ...wide, width: 'tablet', touch: true } };
export const PhoneWidth: Story = { args: { ...wide, touch: true }, globals: { viewport: { value: 'mobile1', isRotated: false } } };
export const PhoneDetails: Story = { args: { detailsOf: 'photos' }, globals: { viewport: { value: 'mobile1', isRotated: false } } };
export const ThirtyModules: Story = { args: { modules: thirtyModuleItems } };
