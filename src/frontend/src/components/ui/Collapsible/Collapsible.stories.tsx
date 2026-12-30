import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { Collapsible } from './Collapsible';

const meta = {
  title: 'Components/Collapsible',
  component: Collapsible,
  tags: ['autodocs'],
  args: {
    title: 'How it is calculated',
    headingLevel: 3,
    children: 'The sum of the expected numbers, and a range around it.',
  },
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

const content = /The sum of the expected numbers/;

export const Closed: Story = {
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole('button', { name: 'How it is calculated' });
    await expect(title).toHaveAttribute('aria-expanded', 'false');
    // Present for the page search, but neither seen nor read
    await expect(canvas.getByText(content).closest('[hidden]')).toHaveAttribute('hidden', 'until-found');

    await userEvent.click(title);
    await expect(title).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText(content).closest('[hidden]')).toBeNull();

    await userEvent.click(title);
    await expect(title).toHaveAttribute('aria-expanded', 'false');
  },
};

export const Open: Story = { args: { defaultOpen: true } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'How it is calculated' })).toHaveFocus();
  },
};

/** The browser opens it when its page search finds something inside */
export const FoundByThePageSearch: Story = {
  play: async ({ canvas }) => {
    canvas.getByText(content).dispatchEvent(new Event('beforematch', { bubbles: true }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'How it is calculated' })).toHaveAttribute('aria-expanded', 'true'));
  },
};

export const LongContent: Story = {
  args: {
    defaultOpen: true,
    children: Array.from({ length: 12 }, (_, index) => <p key={index}>{index + 1}. Each step uses the numbers of the one before.</p>),
  },
};

export const LongTitleOnAPhone: Story = {
  args: { title: 'How the expected effort and the range of an area and of the whole project are calculated', defaultOpen: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const TwoInARow: Story = {
  render: (args) => (
    <>
      <Collapsible {...args} />
      <br />
      <Collapsible {...args} title="Where the numbers come from">
        Three sources, each with its address.
      </Collapsible>
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'How it is calculated' }));
    await expect(canvas.getByRole('button', { name: 'Where the numbers come from' })).toHaveAttribute('aria-expanded', 'false');
  },
};

/** A group of entries with their number has no frame, because the entries bring their own */
export const WithACount: Story = {
  args: { title: 'Exclusions', count: 1200, defaultOpen: true, children: 'What we will not do.' },
};

/** Only the arrow turns, and with "reduce motion" in the system settings it turns at once */
export const ReducedMotion: Story = {
  parameters: {
    docs: { description: { story: 'The duration of the arrow comes from a token, which is 0 with "reduce motion" in the system settings.' } },
  },
};
