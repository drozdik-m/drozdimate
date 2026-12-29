import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { ToastProvider, ToastViewport } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { withRouter } from '@/storybook/withRouter';
import type { Warranty } from '../api';
import { WarrantyForm } from './WarrantyForm';

const meta = {
  title: 'Projects/WarrantyForm',
  component: WarrantyForm,
  decorators: [
    (Story) => (
      <ToastProvider>
        <Story />
        <ToastViewport />
      </ToastProvider>
    ),
    withRouter,
  ],
  args: {
    projectId: 'demo',
    warranty: { percent: 20, version: 'v1' },
    onSave: fn(async ({ percent }: Warranty) => ({ percent, version: 'v2' })),
    onLoadLatest: fn(async () => ({ percent: 45, version: 'v2' })),
    onDirtyChange: fn(),
  },
} satisfies Meta<typeof WarrantyForm>;

export default meta;
type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story['play']>;

const type = async ({ canvas, userEvent }: Parameters<Play>[0], text: string) => {
  const field = canvas.getByRole('textbox');
  await userEvent.clear(field);
  await userEvent.type(field, text);
};

const change: Play = async (context) => {
  await type(context, '30');
  await context.userEvent.click(context.canvas.getByRole('button', { name: 'Save warranty' }));
};

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Use default' })).toHaveAttribute('aria-disabled', 'true');
  },
};

/** Another number is stored: "Use default" fills in 20, and "Save" stores it */
export const DefaultAvailable: Story = {
  args: { warranty: { percent: 30, version: 'v1' } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Use default' }));
    await expect(canvas.getByRole('textbox')).toHaveValue('20');
    await expect(canvas.getByRole('button', { name: 'Save warranty' })).toBeEnabled();
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

export const Changed: Story = {
  play: async (context) => {
    await type(context, '30');
    await expect(context.canvas.getByRole('button', { name: 'Save warranty' })).toBeEnabled();
  },
};

export const Invalid: Story = {
  play: async (context) => {
    await type(context, '101');
    await context.userEvent.click(context.canvas.getByRole('button', { name: 'Save warranty' }));
    await expect(context.canvas.getByText('The warranty must be a whole number from 0 to 100.')).toBeVisible();
  },
};

export const Saving: Story = {
  args: { onSave: fn(() => new Promise<never>(() => undefined)) },
  play: change,
};

export const Failed: Story = {
  args: { onSave: fn(() => Promise.reject(new ApiError(500))) },
  play: async (context) => {
    await change(context);
    await waitFor(() => expect(context.canvas.getByText('The warranty could not be saved. Try again.')).toBeVisible());
    await expect(context.canvas.getByRole('textbox')).toHaveValue('30');
  },
};

export const ChangedBySomeoneElse: Story = {
  args: { onSave: fn(() => Promise.reject(new ApiError(409, { code: 'ProjectWarrantyChanged' }))) },
  play: async (context) => {
    await change(context);
    await waitFor(() => expect(context.canvas.getByRole('button', { name: 'Load latest version' })).toBeVisible());
    await expect(context.canvas.getByRole('textbox')).toHaveValue('30');
  },
};

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
