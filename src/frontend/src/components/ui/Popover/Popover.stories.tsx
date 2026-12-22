import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { InfoTrigger } from './InfoTrigger';
import { Popover } from './Popover';

const meta = {
  title: 'Components/Popover',
  component: Popover,
  tags: ['autodocs'],
  args: {
    label: 'Description of Login',
    trigger: <InfoTrigger label="Show the description of Login" />,
    children: 'Two fields and a button.\n\nThe password can be shown.',
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

const popup = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Description of Login' });

export const Hover: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button'));
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

export const Focus: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(canvas.getByRole('button')).toHaveFocus();
  },
};

export const Tap: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.pointer([{ keys: '[TouchA]', target: canvas.getByRole('button') }]);
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

/** Scrolls inside; Tab moves from the button into the text, so the arrow keys scroll it */
export const LongText: Story = {
  args: { children: Array.from({ length: 60 }, (_, index) => `${index + 1}. The form tells what is wrong with each field.`).join('\n') },
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());
    const content = within(dialog).getByRole('region');
    await expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    await expect(dialog.getBoundingClientRect().height).toBeLessThanOrEqual(window.innerHeight / 2 + 8);

    await userEvent.tab();
    await waitFor(() => expect(content).toHaveFocus());
    await expect(dialog).toBeVisible();
  },
};
