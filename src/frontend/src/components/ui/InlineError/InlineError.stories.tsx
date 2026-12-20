import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { InlineError } from './InlineError';

const meta = {
  title: 'Components/InlineError',
  component: InlineError,
  tags: ['autodocs'],
  args: { onRetry: fn() },
} satisfies Meta<typeof InlineError>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('This part of the page could not be loaded.');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const CustomMessage: Story = {
  args: { message: 'The user count could not be loaded.' },
};

export const Retrying: Story = {
  args: { retrying: true },
};

/** Only the message, for when a retry is more trouble than it is worth */
export const WithoutActions: Story = {
  args: { onRetry: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

/** "Reload page" alone; the story does not press it, because that would reload Storybook */
export const ReloadPage: Story = {
  args: { onRetry: undefined, reload: true },
};

export const TryAgainAndReloadPage: Story = {
  args: { reload: true },
};
