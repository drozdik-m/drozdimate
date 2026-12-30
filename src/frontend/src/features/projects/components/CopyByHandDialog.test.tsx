import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CopyByHandDialog } from './CopyByHandDialog';

const text = '# Test project\n\nExported on 30 Dec 2026.\n';

function Harness({ onTryAgain = () => Promise.resolve(false) }: { onTryAgain?: () => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Copy Markdown
      </button>
      <CopyByHandDialog open={open} onOpenChange={setOpen} text={text} onTryAgain={onTryAgain} />
    </>
  );
}

async function openDialog(onTryAgain?: () => Promise<boolean>) {
  render(<Harness onTryAgain={onTryAgain} />);
  await userEvent.click(screen.getByRole('button', { name: 'Copy Markdown' }));
  await screen.findByRole('alertdialog', { name: 'Copy the Markdown by hand' });
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Markdown' });
}

const selected = (field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd);

describe('CopyByHandDialog', () => {
  it('opens with the whole text selected, which cannot be edited', async () => {
    const field = await openDialog();

    await waitFor(() => expect(field).toHaveFocus());
    expect(selected(field)).toBe(text);
    expect(field).toHaveAttribute('readonly');
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(/Press Ctrl\+C, or Cmd\+C on a Mac, to copy the selected text\.$/);
  });

  it.each([
    ['Close', () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('closes with %s and gives the focus back', async (_, close) => {
    await openDialog();

    await close();

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy Markdown' })).toHaveFocus());
  });

  it('says that the browser refused again, and selects the text again', async () => {
    const onTryAgain = vi.fn(() => Promise.resolve(false));
    const field = await openDialog(onTryAgain);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('The browser refused access again.')).toBeInTheDocument();
    expect(onTryAgain).toHaveBeenCalledOnce();
    expect(field).toHaveFocus();
    expect(selected(field)).toBe(text);
  });

  it('says nothing when the second try works', async () => {
    await openDialog(() => Promise.resolve(true));

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.queryByText(/refused access again/)).not.toBeInTheDocument();
  });
});
