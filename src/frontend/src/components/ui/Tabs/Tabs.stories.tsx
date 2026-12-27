import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Tabs } from './Tabs';

const meta = {
  title: 'Components/Tabs',
  component: Tabs.Root,
  tags: ['autodocs'],
  args: { defaultValue: 'write' },
  render: (args) => (
    <Tabs.Root {...args}>
      <Tabs.List aria-label="Description view">
        <Tabs.Tab value="write">Write</Tabs.Tab>
        <Tabs.Tab value="preview">Preview</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="write">The text box goes here.</Tabs.Panel>
      <Tabs.Panel value="preview">The formatted text goes here.</Tabs.Panel>
    </Tabs.Root>
  ),
} satisfies Meta<typeof Tabs.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SecondSelected: Story = {
  args: { defaultValue: 'preview' },
  play: async ({ canvas }) => {
    const weightOf = (name: string) => getComputedStyle(canvas.getByRole('tab', { name })).fontWeight;
    await expect(weightOf('Preview')).toBe('700');
    await expect(weightOf('Write')).toBe('500');
  },
};

const manyTabs = [
  'Write',
  'Preview',
  'History',
  'Comments',
  'Attachments',
  'Linked tasks',
  'Permissions',
  'Activity',
  'Export',
  'Advanced settings',
];

/** More tabs than fit: the row scrolls inside itself, and arrow keys bring the focused tab into view */
export const ManyTabs: Story = {
  args: { defaultValue: 'History' },
  render: (args) => (
    <Tabs.Root {...args}>
      <Tabs.List aria-label="Project views">
        {manyTabs.map((tab) => (
          <Tabs.Tab key={tab} value={tab}>
            {tab}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {manyTabs.map((tab) => (
        <Tabs.Panel key={tab} value={tab}>
          The {tab.toLowerCase()} view.
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  ),
};

export const ManyTabsOnMobile: Story = {
  ...ManyTabs,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

export const KeyboardFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Preview' })).toHaveFocus();
  },
};
