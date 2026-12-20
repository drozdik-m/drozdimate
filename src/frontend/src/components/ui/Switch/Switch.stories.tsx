import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Switch } from './Switch';

const meta = {
  title: 'Components/Switch',
  component: Switch,
  tags: ['autodocs'],
  args: { children: 'Show completed tasks' },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: 'Show completed tasks' });
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard(' ');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
  },
};

export const On: Story = { args: { defaultChecked: true } };

export const Disabled: Story = {
  render: (args) => (
    <>
      <Switch {...args} disabled>
        Disabled, off
      </Switch>
      <Switch {...args} disabled defaultChecked>
        Disabled, on
      </Switch>
    </>
  ),
};

export const WithDescription: Story = {
  args: { description: 'Completed tasks move to the bottom of each list.' },
};

export const LongLabel: Story = {
  args: {
    children:
      'Show completed tasks, archived tasks and tasks assigned to people who have left the project in every list and board view',
  },
};
