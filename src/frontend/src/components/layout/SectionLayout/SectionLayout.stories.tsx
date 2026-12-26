import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileText, Settings } from 'lucide-react';
import { expect } from 'storybook/test';
import { SectionLayout } from './SectionLayout';
import styles from './SectionLayout.stories.module.scss';

interface DemoProps {
  items: string[];
  current: string;
}

function Demo({ items, current }: DemoProps) {
  return (
    <SectionLayout.Root>
      <SectionLayout.Nav aria-label="Project sections">
        {items.map((item) => (
          <SectionLayout.NavItem
            key={item}
            href={`#${item.toLowerCase()}`}
            current={item === current}
            icon={item === 'Settings' ? <Settings /> : <FileText />}
          >
            {item}
          </SectionLayout.NavItem>
        ))}
      </SectionLayout.Nav>
      <SectionLayout.Content>
        <div className={styles.Panel}>
          <h2>{current}</h2>
          <p>The selected section&apos;s content.</p>
        </div>
      </SectionLayout.Content>
    </SectionLayout.Root>
  );
}

const meta = {
  title: 'Layout/SectionLayout',
  component: Demo,
  tags: ['autodocs'],
  args: { items: ['Description', 'Settings'], current: 'Description' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

type PlayContext = Parameters<NonNullable<Story['play']>>[0];

const boxes = (canvas: PlayContext['canvas']) => ({
  menu: canvas.getByRole('navigation').getBoundingClientRect(),
  content: canvas.getByRole('heading', { name: 'Description' }).getBoundingClientRect(),
});

const expectMenuAbove = async ({ canvas }: PlayContext) => {
  const { menu, content } = boxes(canvas);
  await expect(menu.bottom).toBeLessThanOrEqual(content.top);
  await expect(menu.left).toBeLessThanOrEqual(content.left);
};

/** A tablet held upright keeps the menu above, so the content has the whole width */
export const Width768: Story = {
  globals: { viewport: { value: 'width768', isRotated: false } },
  play: expectMenuAbove,
};

/** So does a window over half of a large screen */
export const Width960: Story = {
  globals: { viewport: { value: 'width960', isRotated: false } },
  play: expectMenuAbove,
};

export const Width1024: Story = {
  globals: { viewport: { value: 'width1024', isRotated: false } },
  play: async ({ canvas }) => {
    const { menu, content } = boxes(canvas);
    await expect(menu.right).toBeLessThanOrEqual(content.left);
    await expect(menu.top).toBeLessThanOrEqual(content.top);
  },
};

export const ManyItemsOnMobile: Story = {
  args: {
    items: ['Description', 'Settings', 'Members', 'Tasks', 'Calendar', 'Files', 'History', 'Integrations'],
    current: 'Settings',
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const LongName: Story = {
  args: {
    items: ['Description', 'Settings for the south garden redesign and the shared allotment beds'],
    current: 'Description',
  },
};

export const KeyboardFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Settings' })).toHaveFocus();
  },
};
