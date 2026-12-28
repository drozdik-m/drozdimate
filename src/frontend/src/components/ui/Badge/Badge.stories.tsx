import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Badge } from './Badge';

const meta = {
  title: 'Components/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: { children: 'Outdated' },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};

export const Muted: Story = { args: { tone: 'muted' } };

/** Low, medium and high always name their level, because color alone says nothing to some people */
export const Tones: Story = {
  render: () => (
    <p>
      <Badge>Neutral</Badge> <Badge tone="muted">Muted</Badge> <Badge tone="low">Low</Badge> <Badge tone="medium">Medium</Badge> <Badge tone="high">High</Badge>
    </p>
  ),
};

export const LongText: Story = {
  args: { children: 'Replaced by a newer version that the client sent after the second workshop in the regional office' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};

export const InHeading: Story = {
  render: (args) => (
    <h2>
      Requirements v1 <Badge {...args} />
    </h2>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Requirements v1 Outdated' })).toBeVisible();
  },
};
