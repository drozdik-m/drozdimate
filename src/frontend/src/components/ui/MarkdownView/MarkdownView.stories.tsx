import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { MarkdownView } from './MarkdownView';

const everything = `# Garden redesign

A plan for the **south garden**, with _new beds_ and ~~the old shed~~ gone.

## Beds

1. Kale and chard
2. Tomatoes along the fence
3. Herbs near the kitchen door

- [x] Measure the plot
- [ ] Order gravel

> Water early in the morning, before the sun reaches the beds.

Inline \`code\` and a block:

\`\`\`
bed-a: kale, chard
bed-b: tomatoes
\`\`\`

| Bed | Plant | Sun | Water | Notes |
| --- | --- | --- | --- | --- |
| A | Kale | Partial | Daily | Cover against frost in late autumn |
| B | Tomatoes | Full | Every other day | Tie to the fence as they grow |

---

See [the seed catalogue](https://example.com/seeds) and the plan below.

![Sketch of the beds](https://example.com/plan.png)
`;

const meta = {
  title: 'Components/MarkdownView',
  component: MarkdownView,
  tags: ['autodocs'],
  args: { source: everything },
} satisfies Meta<typeof MarkdownView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // The renderer is a lazy chunk; when the unit and browser tests share the machine, it can take more than the default second
    await expect(await canvas.findByRole('heading', { level: 1, name: 'Garden redesign' }, { timeout: 5000 })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Image: Sketch of the beds/ })).toBeVisible();
  },
};

export const Empty: Story = {
  args: { source: '' },
};

/** Raw HTML is dropped and the javascript: link loses its address */
export const UnsafeInput: Story = {
  args: {
    source: 'Safe text.\n\n<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[Click me](javascript:alert(1))',
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText('Click me')).toBeVisible();
    await expect(canvasElement.querySelector('script, img')).toBeNull();
  },
};

export const LongUnbrokenText: Story = {
  args: { source: `A long address: https://example.com/${'very-long-segment-'.repeat(12)}end` },
};
