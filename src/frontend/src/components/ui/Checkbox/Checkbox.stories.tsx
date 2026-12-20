import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Checkbox } from './Checkbox';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  args: { children: 'Email me when someone comments' },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {
  play: async ({ canvas, userEvent }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Email me when someone comments' });
    await userEvent.tab();
    await expect(checkbox).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(checkbox).toBeChecked();
    await userEvent.keyboard(' ');
    await expect(checkbox).not.toBeChecked();

    // WCAG 2.2 AA target size: the box alone is at least 24 by 24 CSS pixels
    const box = checkbox.getBoundingClientRect();
    await expect(box.width).toBeGreaterThanOrEqual(24);
    await expect(box.height).toBeGreaterThanOrEqual(24);
  },
};

export const Checked: Story = { args: { defaultChecked: true } };

export const Indeterminate: Story = { args: { indeterminate: true, children: 'Select all projects' } };

export const Disabled: Story = {
  render: (args) => (
    <>
      <Checkbox {...args} disabled>
        Disabled, unchecked
      </Checkbox>
      <Checkbox {...args} disabled defaultChecked>
        Disabled, checked
      </Checkbox>
    </>
  ),
};

export const Invalid: Story = {
  args: { children: 'I accept the terms of service', error: 'Accept the terms to create an account.' },
};

export const WithDescription: Story = {
  args: { description: 'At most one email a day, and you can turn it off at any time.' },
};

export const LongLabel: Story = {
  args: {
    children:
      'Email me a weekly summary of every comment, mention, status change and new file across all the projects I follow, including archived ones',
  },
};
