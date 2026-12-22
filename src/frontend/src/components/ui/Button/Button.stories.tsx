import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight, Download, Plus } from 'lucide-react';
import { expect, fn } from 'storybook/test';
import { Button } from './Button';
import styles from './Button.stories.module.scss';

const meta = {
  title: 'Components/Button',
  component: Button,
  tags: ['autodocs'],
  args: { children: 'Save changes', onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost', 'ghostDanger', 'danger'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    iconStart: { control: false },
    iconEnd: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { variant: 'primary' },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Save changes' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Secondary: Story = { args: { variant: 'secondary' } };

export const Ghost: Story = { args: { variant: 'ghost' } };

export const Danger: Story = { args: { variant: 'danger', children: 'Delete account' } };

export const GhostDanger: Story = { args: { variant: 'ghostDanger', children: 'Remove' } };

export const Sizes: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args} size="md">
        Medium
      </Button>
      <Button {...args} size="lg">
        Large
      </Button>
    </div>
  ),
};

export const WithIcons: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <Button {...args} iconStart={<Plus />}>
        Add item
      </Button>
      <Button {...args} variant="secondary" iconEnd={<ArrowRight />}>
        Continue
      </Button>
      <Button {...args} variant="ghost" iconStart={<Download />}>
        Download
      </Button>
    </div>
  ),
};

export const FullWidth: Story = {
  args: { fullWidth: true },
  render: (args) => (
    <div className={styles.Narrow}>
      <Button {...args} />
    </div>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div className={styles.Row}>
      {(['primary', 'secondary', 'ghost', 'ghostDanger', 'danger'] as const).map((variant) => (
        <Button key={variant} {...args} variant={variant} disabled>
          {variant}
        </Button>
      ))}
    </div>
  ),
};

export const Loading: Story = {
  args: { loading: true, children: 'Saving' },
};

export const LongLabel: Story = {
  args: {
    children: 'Save the changes to this very long project name and notify everyone who follows it',
    iconStart: <Plus />,
  },
  render: (args) => (
    <div className={styles.Narrow}>
      <Button {...args} />
    </div>
  ),
};

// Hover and active are pointer states; check them by hovering and pressing in the canvas
export const AllStates: Story = {
  render: (args) => (
    <div className={styles.Grid}>
      {(['primary', 'secondary', 'ghost', 'danger'] as const).map((variant) => (
        <div key={variant} className={styles.Cell}>
          <code>{variant}</code>
          <Button {...args} variant={variant}>
            Rest
          </Button>
          <Button {...args} variant={variant} disabled>
            Disabled
          </Button>
          <Button {...args} variant={variant} loading>
            Loading
          </Button>
        </div>
      ))}
    </div>
  ),
};
