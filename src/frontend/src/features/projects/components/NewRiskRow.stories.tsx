import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { longestRiskText } from './riskDemoData';
import { NewRiskRow } from './NewRiskRow';
import { RiskRows } from './RiskRows';

const meta = {
  title: 'Projects/NewRiskRow',
  component: NewRiskRow,
  args: { count: 12, onAdd: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <RiskRows groups={[]} onMove={fn()}>
        <Story />
      </RiskRows>
    ),
  ],
} satisfies Meta<typeof NewRiskRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The placeholder shows how to say what a risk is */
export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'New risk' })).toHaveFocus();
    await expect(canvas.getByRole('textbox')).toHaveAttribute('placeholder', 'Because of …, … may happen, which means …');
  },
};

/** Grows with its text */
export const Typed: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.click(input);
    await userEvent.paste(longestRiskText);
    await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight + 1);
  },
};

export const TooLong: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('textbox'));
    await userEvent.paste(`${longestRiskText} And twelve.`);
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('alert')).toHaveTextContent('12 characters too long. A risk can have at most 500.');
  },
};

/** The whole placeholder can be read */
export const PhoneWidth: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
