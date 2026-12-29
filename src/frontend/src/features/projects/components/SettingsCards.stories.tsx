import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { SettingsCards } from './SettingsCards';

const meta = {
  title: 'Projects/SettingsCards',
  component: SettingsCards,
  decorators: [withRouter],
  args: { projectId: 'demo' },
} satisfies Meta<typeof SettingsCards>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Hover and press a card with the pointer to see both states */
export const Desktop: Story = {
  globals: { viewport: { value: 'width1280', isRotated: false } },
};

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
    const [first, second] = canvas.getAllByRole('listitem').map((card) => card.getBoundingClientRect());
    await expect(second?.top).toBeGreaterThan(first?.bottom ?? Infinity);
  },
};

/** Tab stops once for each card */
export const KeyboardFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    for (const name of ['General', 'Estimation', 'Risks', 'Warranty']) {
      await userEvent.tab();
      await expect(canvas.getByRole('link', { name })).toHaveFocus();
    }
  },
};
