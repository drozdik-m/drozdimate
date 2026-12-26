import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Link } from '@/components/ui/Link';
import { Prose, ProseTable } from './Prose';

const meta = {
  title: 'Components/Prose',
  component: Prose,
  tags: ['autodocs'],
  args: {
    children: (
      <>
        <p>How sure you want to be that the actual effort ends inside the range. Higher number, wider ranges.</p>
        <ul>
          <li>8 of 10 projects end inside the range</li>
          <li>1 ends below it</li>
          <li>
            <strong>1 ends above it</strong>
          </li>
        </ul>
        <h4>How to choose</h4>
        <table>
          <thead>
            <tr>
              <th scope="col">Use</th>
              <th scope="col">When</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>50 %</td>
              <td>You compare options. The range is missed every second time</td>
            </tr>
            <tr>
              <td>80 % (default)</td>
              <td>You do everyday planning</td>
            </tr>
          </tbody>
        </table>
        <h4>Formula</h4>
        <p>
          <code>Expected = (optimistic + 4 × most likely + pessimistic) ÷ 6</code>
        </p>
        <p>
          More in <Link href="#guide">the guide</Link> and on{' '}
          <Link href="https://example.com/guide" external>
            another site
          </Link>
          .
        </p>
      </>
    ),
  },
} satisfies Meta<typeof Prose>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Small: Story = { args: { size: 'sm' } };

/** Long formulas and words wrap; the page never scrolls sideways */
export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const root = canvasElement.ownerDocument.documentElement;
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  },
};

/** A table with many columns scrolls in its own box, which the keyboard reaches */
export const WideTable: Story = {
  args: {
    children: (
      <ProseTable label="Hours per month">
        <tbody>
          <tr>
            {Array.from({ length: 24 }, (_, index) => (
              <td key={index}>Month&nbsp;{index + 1}</td>
            ))}
          </tr>
        </tbody>
      </ProseTable>
    ),
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole('region', { name: 'Hours per month' });
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
  },
};
