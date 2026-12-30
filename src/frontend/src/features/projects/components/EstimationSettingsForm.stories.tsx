import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { ToastProvider, ToastViewport } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { withRouter } from '@/storybook/withRouter';
import type { EstimationSettings } from '../api';
import { defaultEstimation } from '../limits';
import { EstimationSettingsForm } from './EstimationSettingsForm';

const settings: EstimationSettings = { ...defaultEstimation, version: 'v1' };

const meta = {
  title: 'Projects/EstimationSettingsForm',
  component: EstimationSettingsForm,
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
    settings,
    onSave: fn(async (changed: EstimationSettings) => ({ ...changed, version: 'v2' })),
    onLoadLatest: fn(async () => ({ ...settings, correlation: 0.3, version: 'v2' })),
    onDirtyChange: fn(),
  },
} satisfies Meta<typeof EstimationSettingsForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Defaults: Story = {};

export const Changed: Story = {
  args: { settings: { correlation: 0.4, spreadDivisor: 2.6, rangeConfidence: 90, version: 'v1' } },
};

export const Invalid: Story = {
  play: async ({ canvas, userEvent }) => {
    const correlation = canvas.getByRole('textbox', { name: 'Correlation between items' });
    await userEvent.clear(correlation);
    await userEvent.type(correlation, '1.5');
    await userEvent.clear(canvas.getByRole('textbox', { name: 'Spread divisor' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save estimation settings' }));
    await expect(canvas.getByText('The correlation must be from 0 to 1, with at most 2 decimal places.')).toBeVisible();
    await expect(canvas.getByText('The spread divisor must be from 1 to 6, with at most 1 decimal place.')).toBeVisible();
  },
};

const change: Story['play'] = async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole('radio', { name: /^95\s%$/ }));
  await userEvent.click(canvas.getByRole('button', { name: 'Save estimation settings' }));
};

export const Saving: Story = {
  args: { onSave: fn(() => new Promise<never>(() => undefined)) },
  play: change,
};

export const ChangedBySomeoneElse: Story = {
  args: { onSave: fn(() => Promise.reject(new ApiError(409, { code: 'EstimationSettingsChanged' }))) },
  play: async (context) => {
    await change(context);
    await waitFor(() => expect(context.canvas.getByRole('button', { name: 'Load latest version' })).toBeVisible());
    await expect(context.canvas.getByRole('radio', { name: /^95\s%$/ })).toBeChecked();
  },
};

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};
