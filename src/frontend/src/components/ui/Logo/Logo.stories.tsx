import type { Meta, StoryObj } from '@storybook/react-vite';
import { cx } from '@/lib/cx';
import { Logo } from './Logo';
import styles from './Logo.stories.module.scss';

const meta = {
  title: 'Components/Logo',
  component: Logo,
  tags: ['autodocs'],
  args: { title: 'Drozdimate', size: 'md' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className={styles.Row}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <div key={size} className={styles.Item}>
          <Logo {...args} size={size} title={`Drozdimate, ${size}`} />
          <code>{size}</code>
        </div>
      ))}
    </div>
  ),
};

export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <div className={cx(styles.Surface, styles.onBg)}>
        <Logo {...args} size="lg" title="Drozdimate on the page background" />
        <code>--color-bg</code>
      </div>
      <div className={cx(styles.Surface, styles.onPrimary)}>
        <Logo {...args} size="lg" title="Drozdimate on primary" />
        <code>--color-primary</code>
      </div>
      <div className={cx(styles.Surface, styles.onInk)}>
        <Logo {...args} size="lg" title="Drozdimate on ink" />
        <code>--color-text</code>
      </div>
    </div>
  ),
};

export const DecorativeVsLabelled: Story = {
  render: (args) => (
    <div className={styles.Row}>
      <div className={styles.Item}>
        <Logo {...args} title={undefined} />
        <span>Decorative: hidden from assistive technology, next to visible text</span>
      </div>
      <div className={styles.Item}>
        <Logo {...args} title="Drozdimate" />
        <span>Labelled: an image named “Drozdimate”</span>
      </div>
    </div>
  ),
};
