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
    await expect(await canvas.findByRole('heading', { level: 3, name: 'Garden redesign' }, { timeout: 5000 })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Image: Sketch of the beds/ })).toBeVisible();
  },
};

const sizeOf = (element: HTMLElement) => Number.parseFloat(getComputedStyle(element).fontSize);

/** Headings of the text rank below those of the page, from level 3 on, and look as written */
export const BelowPageHeading: Story = {
  args: { source: [1, 2, 3, 4, 5, 6].map((level) => `${'#'.repeat(level)} Written as level ${level}\n\nText below it.`).join('\n\n') },
  render: (args) => (
    <>
      <h2>Client brief</h2>
      <MarkdownView {...args} />
    </>
  ),
  play: async ({ canvas }) => {
    const first = await canvas.findByRole('heading', { level: 3, name: 'Written as level 1' }, { timeout: 5000 });
    const second = canvas.getByRole('heading', { level: 4, name: 'Written as level 2' });
    const third = canvas.getByRole('heading', { level: 5, name: 'Written as level 3' });
    const last = canvas.getByRole('heading', { level: 8, name: 'Written as level 6' });
    await expect(sizeOf(first)).toBeGreaterThan(sizeOf(second));
    await expect(sizeOf(second)).toBeGreaterThan(sizeOf(third));
    await expect(sizeOf(third)).toBeGreaterThan(sizeOf(last));
    await expect(getComputedStyle(last).fontWeight).toBe('700');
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
