import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { ToastProvider, ToastViewport } from './Toast';
import { useToast } from './useToast';
import styles from './Toast.stories.module.scss';

function Demo() {
  const toast = useToast();
  return (
    <div className={styles.Actions}>
      <Button onClick={() => toast.success({ title: 'Description saved' })}>Success</Button>
      <Button variant="secondary" onClick={() => toast.success({ title: 'Project deleted', description: 'Garden is gone.' })}>
        With description
      </Button>
      <Button variant="danger" onClick={() => toast.error({ title: 'Saving failed', description: 'Try again in a moment.' })}>
        Error
      </Button>
    </div>
  );
}

const meta = {
  title: 'Components/Toast',
  component: ToastViewport,
  tags: ['autodocs'],
  // The app's five-second default; hovering or focusing a toast pauses it
  render: () => (
    <ToastProvider>
      <Demo />
      <ToastViewport />
    </ToastProvider>
  ),
} satisfies Meta<typeof ToastViewport>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Success' }));
    const page = within(canvasElement.ownerDocument.body);
    // The toast fades in, so it is transparent for its first frames
    const title = await page.findByText('Description saved');
    await waitFor(() => expect(title).toBeVisible());
  },
};

export const Failure: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Error' }));
  },
};

export const Stacked: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Success' }));
    await userEvent.click(canvas.getByRole('button', { name: 'With description' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Error' }));
  },
};
