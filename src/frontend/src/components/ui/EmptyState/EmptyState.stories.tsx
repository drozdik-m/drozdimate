import type { Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from './EmptyState';

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  tags: ['autodocs'],
  args: { title: 'No projects yet' },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAction: Story = {
  args: {
    children: <p>Projects you create or join appear here.</p>,
    action: <Button iconStart={<Plus />}>New project</Button>,
  },
};

export const WithoutAction: Story = {
  args: {
    title: 'No members yet',
    children: <p>Inviting people comes in a later version.</p>,
  },
};
