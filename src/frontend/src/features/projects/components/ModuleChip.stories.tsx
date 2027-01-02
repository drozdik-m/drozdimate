import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { Badge } from '@/components/ui/Badge';
import { moduleColors } from '../variants/moduleColors';
import { ModuleChip } from './ModuleChip';
import styles from './ModuleChip.stories.module.scss';

const meta = {
  title: 'Projects/Variants/ModuleChip',
  component: ModuleChip,
  args: { entry: 'Login page', module: { name: 'Sign-in', color: 'violet' }, onPress: fn() },
} satisfies Meta<typeof ModuleChip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The ten colors in the order in which new modules get them: as an own module, and as a followed one */
export const EveryColor: Story = {
  render: ({ onPress }) => (
    <>
      {[undefined, 'Profile picture'].map((from) => (
        <div key={from ?? 'own'} className={styles.Row}>
          {moduleColors.map(({ value, name }) => (
            <ModuleChip key={value} entry="Login page" module={{ name, color: value, from }} onPress={onPress} />
          ))}
        </div>
      ))}
    </>
  ),
};

export const Own: Story = {
  play: async ({ canvas, args, userEvent }) => {
    const chip = canvas.getByRole('button', { name: 'Module of Login page: Sign-in' });
    await userEvent.click(chip);
    await expect(args.onPress).toHaveBeenCalledWith(chip);
  },
};

/** Quieter and without a border. Its name says where the module comes from */
export const Followed: Story = {
  args: { entry: 'Upload and crop', module: { name: 'Profile picture', color: 'indigo', from: 'Profile picture' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Module of Upload and crop: Profile picture, from Profile picture' })).toBeVisible();
  },
};

/** Nothing is seen until the row is pointed at */
export const None: Story = {
  args: { module: null },
  play: async ({ canvas }) => {
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Module of Login page: none' })).opacity).toBe('0');
  },
};

export const NoneHovered: Story = {
  args: { module: null },
  render: (args) => (
    <div className={styles.Hovered}>
      <ModuleChip {...args} />
    </div>
  ),
};

/** The keyboard always shows where it is */
export const NoneFocused: Story = {
  args: { module: null },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    const chip = canvas.getByRole('button', { name: 'Module of Login page: none' });
    await expect(chip).toHaveFocus();
    await expect(getComputedStyle(chip).opacity).toBe('1');
  },
};

/** 60 characters, the longest name, in the column of a list. The pointer shows the whole name */
export const LongName: Story = {
  args: { module: { name: 'Online payments by card, bank transfer and direct debit (EU)', color: 'teal' } },
  render: (args) => (
    <div className={styles.Column}>
      <ModuleChip {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const column = canvasElement.querySelector(`.${styles.Column}`) as HTMLElement;
    await expect(column.scrollWidth).toBeLessThanOrEqual(column.clientWidth);
  },
};

/** Risk levels are green, yellow and red and have no dot, so the two are told apart */
export const BesideRiskLevels: Story = {
  render: ({ onPress }) => (
    <>
      {(['low', 'medium', 'high'] as const).map((tone, index) => (
        <div key={tone} className={styles.Row}>
          <Badge tone={tone}>{{ low: 'Low', medium: 'Medium', high: 'High' }[tone]}</Badge>
          {[moduleColors[index * 3 + 1], moduleColors[index * 3 + 2], moduleColors[index * 3 + 3]].map(({ value, name }) => (
            <ModuleChip key={value} entry="Login page" module={{ name, color: value }} onPress={onPress} />
          ))}
        </div>
      ))}
    </>
  ),
};

/** The button is 44 points high, the chip stays slim */
export const Touch: Story = {
  render: (args) => (
    <div className={styles.Touch}>
      <ModuleChip {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button').getBoundingClientRect().height).toBe(44);
  },
};
