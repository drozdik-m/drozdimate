import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import { TextAreaField } from '@/components/ui/Field';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { MarkdownTabs, type MarkdownTab } from './MarkdownTabs';

function Demo({ text: initial, tab: initialTab }: { text: string; tab: MarkdownTab }) {
  const [text, setText] = useState(initial);
  const [tab, setTab] = useState(initialTab);
  return (
    <MarkdownTabs label="Content view" tab={tab} onTabChange={setTab} preview={<MarkdownView source={text} />}>
      <TextAreaField label="Content" value={text} onValueChange={(value) => setText(String(value))} rows={6} monospace />
    </MarkdownTabs>
  );
}

const meta = {
  title: 'Projects/MarkdownTabs',
  component: Demo,
  args: { text: '# Scope\n\nThe portal for **private customers**.\n\n- Contracts\n- Invoices', tab: 'write' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Write: Story = {};

export const Preview: Story = {
  args: { tab: 'preview' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: 'Scope' }, { timeout: 5000 })).toBeVisible();
  },
};

export const EmptyPreview: Story = { args: { text: '', tab: 'preview' } };
