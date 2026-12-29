import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { WorkItemDemo } from './WorkItemDemo';
import { demoItem } from './workItemDemoData';

// Shown above rows, because the tree sets the widths of both
const items = [demoItem('Login'), demoItem('Fields', { parent: 'Login', estimate: [1, 2, 6] }), demoItem('Report', { estimate: [2.5, 4, 8] })];

const meta = {
  title: 'Projects/WorkItemColumnHeadings',
  component: WorkItemDemo,
  decorators: [withRouter],
  args: { items },
} satisfies Meta<typeof WorkItemDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const namesOf = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole('columnheader')
    .map((heading) => heading.getAttribute('aria-label') ?? heading.textContent);

export const FourColumns: Story = {
  play: async ({ canvasElement }) => {
    await expect(namesOf(canvasElement)).toEqual([
      'Work item',
      'Optimistic, in man-hours',
      'Most likely, in man-hours',
      'Pessimistic, in man-hours',
      'Expected, in man-hours',
      'Actions',
    ]);
    for (const heading of canvasElement.querySelectorAll<HTMLElement>('[data-column]')) {
      await expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth);
    }
  },
};

/** The notes of O, M and P go with their columns */
export const TwoColumns: Story = {
  args: { width: 'phone' },
  play: async ({ canvasElement }) => {
    await expect(namesOf(canvasElement)).toEqual(['Work item', 'Expected, in man-hours']);
    await expect(within(canvasElement).queryByRole('button', { name: 'About Optimistic' })).not.toBeInTheDocument();
  },
};

/** Every sign can be hit with a finger */
export const Touch: Story = {
  args: { touch: true },
  play: async ({ canvas }) => {
    for (const name of ['Optimistic', 'Most likely', 'Pessimistic', 'Expected']) {
      const { width, height } = canvas.getByRole('button', { name: `About ${name}` }).getBoundingClientRect();
      await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    }
  },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About Expected' }));
    const note = await screen.findByRole('dialog', { name: 'About Expected' });
    await waitFor(() => expect(within(note).getByText('The effort to plan with, calculated from your three numbers.')).toBeVisible());
    await expect(within(note).getByRole('link', { name: 'How it is calculated' })).toHaveAttribute('href', '/projects/demo/settings/estimation#calculation');
  },
};
