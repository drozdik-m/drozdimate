import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import { Card } from '@/components/ui/Card';
import { SectionBoundary } from './SectionBoundary';
import styles from './SectionBoundary.stories.module.scss';

let failuresLeft = 0;

/** Fails while failuresLeft is above zero, then renders */
function FlakySection() {
  if (failuresLeft > 0) {
    failuresLeft -= 1;
    throw new Error('The section failed to render.');
  }

  return <p>The section loaded.</p>;
}

/** A page with a failing section next to a working one */
function Page({ failures }: { failures: number }) {
  // Set once per story render, before the section first renders
  useState(() => {
    failuresLeft = failures;
    return failures;
  });

  return (
    <div className={styles.Page}>
      <Card.Root>
        <Card.Title level={2}>Working section</Card.Title>
        <Card.Body>
          <p>This stays visible when its neighbour fails.</p>
        </Card.Body>
      </Card.Root>
      <SectionBoundary message="The user count could not be loaded.">
        <FlakySection />
      </SectionBoundary>
    </div>
  );
}

const meta = {
  title: 'Components/SectionBoundary',
  component: SectionBoundary,
  tags: ['autodocs'],
  args: { children: null },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof SectionBoundary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The section throws once; "Try again" renders it again and it succeeds */
export const ThrowingChild: Story = {
  render: () => <Page failures={1} />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('The user count could not be loaded.');
    await expect(canvas.getByText('This stays visible when its neighbour fails.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(await canvas.findByText('The section loaded.')).toBeVisible();
  },
};
