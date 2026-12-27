import type { ReactNode } from 'react';
import { Tabs } from '@/components/ui/Tabs';

export type MarkdownTab = 'write' | 'preview';

export interface MarkdownTabsProps {
  /** Names the pair of tabs, such as "Content view" */
  label: string;
  /** The tab shown; without it, the tabs keep it themselves and start with Write */
  tab?: MarkdownTab;
  onTabChange?: (tab: MarkdownTab) => void;
  /** The field to write in. It stays mounted while Preview shows, so it keeps its text, caret and undo history */
  children: ReactNode;
  /** The formatted text; mounted only while it shows */
  preview: ReactNode;
}

/** Write / Preview around one Markdown field */
export function MarkdownTabs({ label, tab, onTabChange, children, preview }: MarkdownTabsProps) {
  return (
    <Tabs.Root
      {...(tab === undefined ? { defaultValue: 'write' } : { value: tab })}
      onValueChange={(value) => onTabChange?.(value === 'preview' ? 'preview' : 'write')}
    >
      <Tabs.List aria-label={label}>
        <Tabs.Tab value="write">Write</Tabs.Tab>
        <Tabs.Tab value="preview">Preview</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="write" keepMounted>
        {children}
      </Tabs.Panel>
      <Tabs.Panel value="preview">{preview}</Tabs.Panel>
    </Tabs.Root>
  );
}
