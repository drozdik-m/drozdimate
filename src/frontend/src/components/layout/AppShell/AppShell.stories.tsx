import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileText, Folder, Folders } from 'lucide-react';
import { expect, fn } from 'storybook/test';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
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

export const WithBreadcrumbs: Story = {
  args: {
    breadcrumbs: (
      <Breadcrumbs
        items={[
          { id: 'projects', icon: <Folders />, text: 'Projects', href: '#projects' },
          { id: 'project', icon: <Folder />, text: 'Garden', href: '#project' },
          { id: 'description', icon: <FileText />, text: 'Description', href: '#description' },
        ]}
      />
    ),
    children: <h1>Garden</h1>,
  },
  play: async ({ canvas }) => {
    const main = canvas.getByRole('main');
    const top = main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingBlockStart);
    // The line and its gap: 2.5rem
    await expect(canvas.getByRole('heading').getBoundingClientRect().top - top).toBeLessThanOrEqual(40.5);
  },
};

export const WithBreadcrumbsOnPhone: Story = {
  ...WithBreadcrumbs,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** A slot whose content renders nothing, such as while a project loads, takes no space */
export const EmptyBreadcrumbs: Story = {
  args: { breadcrumbs: <Breadcrumbs items={[]} />, children: <h1>Garden</h1> },
  play: async ({ canvas }) => {
    const main = canvas.getByRole('main');
    const top = main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingBlockStart);
    await expect(Math.abs(canvas.getByRole('heading').getBoundingClientRect().top - top)).toBeLessThan(1);
  },
};
