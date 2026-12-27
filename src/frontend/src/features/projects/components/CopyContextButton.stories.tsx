import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { ToastProvider, ToastViewport } from '@/components/ui/Toast';
import { CopyContextButton } from './CopyContextButton';

const meta = {
  title: 'Projects/CopyContextButton',
  component: CopyContextButton,
  decorators: [
    (Story) => (
      <ToastProvider>
        <Story />
        <ToastViewport />
      </ToastProvider>
    ),
  ],
  args: {
    hasCurrentDocument: true,
    onLoad: fn(async () => ({ text: 'd'.repeat(84_300), documentCount: 5, outdatedCount: 2 })),
  },
} satisfies Meta<typeof CopyContextButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {};

export const Copying: Story = {
  args: { onLoad: fn(() => new Promise<never>(() => {})) },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Copy context for AI' });
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    await expect(args.onLoad).toHaveBeenCalledOnce();
  },
};

export const NoCurrentDocument: Story = {
  args: { hasCurrentDocument: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Copy context for AI' })).toHaveAccessibleDescription('All documents are marked as outdated.');
  },
};

export const Failed: Story = {
  args: { onLoad: fn(() => Promise.reject(new TypeError('Failed to fetch'))) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Copy context for AI' }));
    const message = await within(canvasElement.ownerDocument.body).findByText('The context was not copied');
    await waitFor(() => expect(message).toBeVisible());
  },
};
