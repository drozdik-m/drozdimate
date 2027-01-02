import type { Meta, StoryObj } from '@storybook/react-vite';
import { NameLabel } from './NameLabel';

const meta = {
  title: 'Projects/Variants/NameLabel',
  component: NameLabel,
  args: { children: 'Basic portal' },
} satisfies Meta<typeof NameLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InAText: Story = {
  render: ({ children }) => (
    <p>
      32.0 MH expected in <NameLabel>{children}</NameLabel>, and the target range.
    </p>
  ),
};
export const InAHeading: Story = {
  render: ({ children }) => (
    <h3>
      Not in <NameLabel>{children}</NameLabel>
    </h3>
  ),
};
/** A name that reads like a part of the sentence */
export const ConfusingName: Story = { ...InAText, args: { children: 'All work without payments' } };
export const LongNameOnAPhone: Story = {
  ...InAText,
  args: { children: 'Portal for households, companies and their accountants, 2027' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
