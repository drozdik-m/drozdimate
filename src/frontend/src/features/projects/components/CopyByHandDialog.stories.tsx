import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { testProject } from '@/test/testProject';
import { buildExport } from '../export/exportContent';
import { presetParts } from '../export/exportParts';
import { toMarkdown } from '../export/toMarkdown';
import { CopyByHandDialog } from './CopyByHandDialog';

const markdown = toMarkdown(buildExport(testProject.export, presetParts.developer, 'mh', ''));

/** Owns `open` like the page Export */
function Demo({ text, isRefusedAgain }: { text: string; isRefusedAgain: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Copy Markdown
      </Button>
      <CopyByHandDialog
        open={open}
        onOpenChange={setOpen}
        text={text}
        onTryAgain={() => {
          setOpen(isRefusedAgain);
          return Promise.resolve(!isRefusedAgain);
        }}
      />
    </>
  );
}

const meta = {
  title: 'Projects/Export/CopyByHandDialog',
  component: Demo,
  args: { text: markdown, isRefusedAgain: true },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

/** The Markdown of the Test Project for a developer. The whole text is selected */
export const LongText: Story = {
  play: async ({ canvasElement }) => {
    const field = await body(canvasElement).findByRole<HTMLTextAreaElement>('textbox', { name: 'Markdown' });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field.selectionEnd - field.selectionStart).toBe(field.value.length);
  },
};

export const ShortText: Story = { args: { text: '# Test project\n\nExported on 30 Dec 2026. Effort in MH.\n' } };

export const RefusedAgain: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(await body(canvasElement).findByRole('button', { name: 'Try again' }));
    await expect(await body(canvasElement).findByText('The browser refused access again.')).toBeVisible();
  },
};

/** The dialog closes, and the page shows its message */
export const TryAgainWorks: Story = {
  args: { isRefusedAgain: false },
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(await body(canvasElement).findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(body(canvasElement).queryByRole('alertdialog')).not.toBeInTheDocument());
  },
};

export const PhoneWidth: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
