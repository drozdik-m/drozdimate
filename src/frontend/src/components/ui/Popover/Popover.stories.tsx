import type { Meta, StoryObj } from '@storybook/react-vite';
import type { MouseEvent } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { Link } from '@/components/ui/Link';
import { Prose } from '@/components/ui/Prose';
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

const note = (
  <Prose size="sm">
    <p>The effort to plan with, calculated from your three numbers.</p>
    <p>
      <code>(optimistic + 4 × most likely + pessimistic) ÷ 6</code>
    </p>
    <ul>
      <li>On a branch: the sum of its items.</li>
    </ul>
  </Prose>
);

export const FormattedContent: Story = {
  args: { children: note },
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(within(dialog).getByRole('listitem')).toHaveTextContent('On a branch: the sum of its items.');
  },
};

// Tells that a link was followed, without leaving the story
const follow = fn((event: MouseEvent<HTMLAnchorElement>) => event.preventDefault());

const noteWithLinks = (
  <Prose size="sm">
    <p>The expected effort of this area, and the target range.</p>
    <p>
      <Link href="#estimation" onClick={follow}>
        Estimation settings
      </Link>
      <br />
      <Link href="#calculation" onClick={follow}>
        How it is calculated
      </Link>
    </p>
  </Prose>
);

/** Tab leads from the button through the text to both links and out again */
export const LinksByKeyboard: Story = {
  args: { children: noteWithLinks },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());

    await userEvent.tab();
    await waitFor(() => expect(within(dialog).getByRole('region')).toHaveFocus());
    await userEvent.tab();
    await waitFor(() => expect(within(dialog).getByRole('link', { name: 'Estimation settings' })).toHaveFocus());
    await userEvent.tab();
    await waitFor(() => expect(within(dialog).getByRole('link', { name: 'How it is calculated' })).toHaveFocus());
    await expect(dialog).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(canvas.getByRole('button')).toHaveFocus();
  },
};

/** The pointer can leave the button for the text, which stays open */
export const LinksByMouse: Story = {
  args: { children: noteWithLinks },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button'));
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());

    const link = within(dialog).getByRole('link', { name: 'How it is calculated' });
    await userEvent.hover(link);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(link).toBeVisible();
    await userEvent.click(link);
    await expect(follow).toHaveBeenCalledOnce();
  },
};

export const LinksByTouch: Story = {
  args: { children: noteWithLinks },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.pointer([{ keys: '[TouchA]', target: canvas.getByRole('button') }]);
    const dialog = await popup(canvasElement);
    await waitFor(() => expect(dialog).toBeVisible());

    await userEvent.pointer([{ keys: '[TouchA]', target: within(dialog).getByRole('link', { name: 'Estimation settings' }) }]);
    await expect(follow).toHaveBeenCalledOnce();
  },
};
