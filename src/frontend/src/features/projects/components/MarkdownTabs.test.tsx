import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MarkdownTabs } from './MarkdownTabs';

describe('MarkdownTabs', () => {
  it('starts with the field and shows the preview on request', async () => {
    const user = userEvent.setup();
    render(
      <MarkdownTabs label="Content view" preview={<p>Formatted</p>}>
        <textarea aria-label="Content" />
      </MarkdownTabs>,
    );
    expect(screen.getByRole('tablist', { name: 'Content view' })).toBeInTheDocument();
    expect(screen.queryByText('Formatted')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(screen.getByText('Formatted')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Content' })).not.toBeInTheDocument();
  });

  it('keeps the text box while Preview shows', async () => {
    const user = userEvent.setup();
    render(
      <MarkdownTabs label="Content view" preview={<p>Formatted</p>}>
        <textarea aria-label="Content" />
      </MarkdownTabs>,
    );
    const box = screen.getByRole('textbox', { name: 'Content' });
    await user.type(box, 'draft');

    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('tab', { name: 'Write' }));

    expect(screen.getByRole('textbox', { name: 'Content' })).toBe(box);
    expect(box).toHaveValue('draft');
  });

  it('leaves the choice to the caller when it sets the tab', async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();
    render(
      <MarkdownTabs label="Content view" tab="write" onTabChange={onTabChange} preview={<p>Formatted</p>}>
        <textarea aria-label="Content" />
      </MarkdownTabs>,
    );

    await user.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(onTabChange).toHaveBeenCalledExactlyOnceWith('preview');
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true');
  });
});
