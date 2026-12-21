import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tabs } from './Tabs';

function Example() {
  return (
    <Tabs.Root defaultValue="write">
      <Tabs.List aria-label="Description view">
        <Tabs.Tab value="write">Write</Tabs.Tab>
        <Tabs.Tab value="preview">Preview</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="write" keepMounted>
        <textarea aria-label="Text" defaultValue="draft" />
      </Tabs.Panel>
      <Tabs.Panel value="preview">Formatted text</Tabs.Panel>
    </Tabs.Root>
  );
}

describe('Tabs', () => {
  it('marks the selected tab and shows its panel', () => {
    render(<Example />);

    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toContainElement(screen.getByRole('textbox', { name: 'Text' }));
  });

  it('switches with a click', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Formatted text')).toBeVisible();
  });

  it('moves between tabs with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.tab();
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveFocus();
  });

  it('keeps a kept-mounted panel and its content while another tab shows', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.type(screen.getByRole('textbox', { name: 'Text' }), ' more');

    await user.click(screen.getByRole('tab', { name: 'Preview' }));
    await user.click(screen.getByRole('tab', { name: 'Write' }));

    expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue('draft more');
  });
});
