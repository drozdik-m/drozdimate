import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { AppShell } from './AppShell';

const meta = {
  title: 'Layout/AppShell',
  component: AppShell,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    userName: 'Jana Nováková',
    onSignOut: fn(),
    children: <p>Page content goes here.</p>,
  },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out' }));
    await expect(args.onSignOut).toHaveBeenCalledOnce();
  },
};

export const LongName: Story = {
  args: { userName: 'Maximiliána Alžběta Wolfensteinová-Karlovská von Hohenbergová' },
};

export const SigningOut: Story = {
  args: { signingOut: true },
};

export const SignOutFailed: Story = {
  args: { signOutError: 'Sign-out failed. Try again.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Sign-out failed. Try again.');
  },
};
