import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive } from 'lucide-react';
import { expect } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { Card } from './Card';
import styles from './Card.stories.module.scss';

const meta = {
  title: 'Components/Card',
  component: Card.Root,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Static: Story = {
  render: (args) => (
    <Card.Root {...args}>
      <Card.Title>Storage</Card.Title>
      <Card.Body>
        <p>3.2 GB of 10 GB used. Old exports are removed after 30 days.</p>
      </Card.Body>
    </Card.Root>
  ),
};

export const WithHeaderFooter: Story = {
  render: (args) => (
    <Card.Root {...args} render={<article />}>
      <Card.Header>
        <Card.Title>Weekly report</Card.Title>
        <span className={styles.Meta}>Updated 19 December 2026</span>
      </Card.Header>
      <Card.Body>
        <p>Twelve tasks closed, four opened. Žofie finished the onboarding flow.</p>
      </Card.Body>
      <Card.Footer>
        <Button size="sm">Share</Button>
        <Button size="sm" variant="ghost">
          Download
        </Button>
      </Card.Footer>
    </Card.Root>
  ),
};

export const Interactive: Story = {
  render: (args) => (
    <>
      <Card.Root {...args} interactive>
        <Card.Title>
          <Card.Link href="#garden">Garden redesign</Card.Link>
        </Card.Title>
        <Card.Body>
          <p>Twelve open tasks, due in March.</p>
        </Card.Body>
      </Card.Root>
      <button type="button">After the card</button>
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Garden redesign' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'After the card' })).toHaveFocus();
  },
};

export const InteractiveWithSecondaryAction: Story = {
  render: (args) => (
    <Card.Root {...args} interactive>
      <Card.Title>
        <Card.Link href="#kitchen">Kitchen renovation</Card.Link>
      </Card.Title>
      <Card.Body>
        <p>Waiting for the electrician&apos;s quote.</p>
      </Card.Body>
      <Card.Footer>
        <Button size="sm" variant="secondary" iconStart={<Archive />}>
          Archive
        </Button>
      </Card.Footer>
    </Card.Root>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Kitchen renovation' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Archive' })).toHaveFocus();
  },
};

export const LongContent: Story = {
  render: (args) => (
    <Card.Root {...args} interactive>
      <Card.Title>
        <Card.Link href="#long">
          Quarterly planning for the community garden, the tool library and the shared kitchen
        </Card.Link>
      </Card.Title>
      <Card.Body>
        <p>
          Collect proposals from every working group, estimate the volunteer hours each one needs, check them
          against the budget agreed in the autumn meeting, and publish the shortlist before the end of January so
          members have two weeks to comment.
        </p>
        <p>Supercalifragilisticexpialidociouslylongunbrokenwordthatmustwrapinsidethecard.</p>
      </Card.Body>
    </Card.Root>
  ),
};
