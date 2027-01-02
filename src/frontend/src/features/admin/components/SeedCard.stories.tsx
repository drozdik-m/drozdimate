import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { ApiError } from '@/lib/api/errors';
import { SeedCard } from './SeedCard';
import styles from './SeedCard.stories.module.scss';

const meta = {
  title: 'Admin/SeedCard',
  component: SeedCard,
  args: {
    name: 'Test Project',
    description:
      'Creates a project called “Test project” with documents, boundaries, areas, over 100 work items, risks, modules and variants covering the situations the project pages handle. You become its only member. Each run creates another project.',
    onSeed: fn(() => Promise.resolve()),
  },
  decorators: [
    (Story) => (
      <div className={styles.Grid}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SeedCard>;

export default meta;
type Story = StoryObj<typeof meta>;

// The dialog is rendered in a portal, outside the canvas
const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Default: Story = {};

export const LongDescription: Story = {
  args: {
    name: 'Project with a year of history and several members',
    description:
      'Creates a project that was worked on for a year. It has members with different habits, areas that were renamed and reordered, and work items that were moved between areas, duplicated and deleted. Use it to check how the pages behave when a project is no longer new: long names wrap, large areas load quickly and the shares still total 100 %. You become its only member, because the other people do not exist. Each run creates another project.',
  },
};

export const DialogOpen: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Seed Test Project' }));

    const dialog = await body(canvasElement).findByRole('alertdialog', { name: 'Seed Test Project?' });
    // It fades in
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(args.onSeed).not.toHaveBeenCalled();
  },
};

export const Running: Story = {
  args: { onSeed: fn(() => new Promise<void>(() => {})) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Seed Test Project' }));
    await userEvent.click(await body(canvasElement).findByRole('button', { name: 'Seed' }));

    await expect(body(canvasElement).getByRole('button', { name: 'Seed' })).toHaveAttribute('aria-busy', 'true');
    await expect(body(canvasElement).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  },
};

export const Failed: Story = {
  args: { onSeed: fn(() => Promise.reject(new ApiError(500, { title: 'Error' }))) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Seed Test Project' }));
    await userEvent.click(await body(canvasElement).findByRole('button', { name: 'Seed' }));

    await expect(await body(canvasElement).findByRole('alert')).toHaveTextContent('The seed failed and nothing was created. Try again.');
  },
};

export const TwoSeeds: Story = {
  render: (args) => (
    <>
      <SeedCard {...args} />
      <SeedCard {...args} name="Empty Project" description="Creates a project without areas and work items." />
    </>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Seed Test Project' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Seed Empty Project' })).toBeVisible();
  },
};
