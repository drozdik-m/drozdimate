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
