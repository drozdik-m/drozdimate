import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkItemUndoMenu } from './WorkItemUndoMenu';

describe('WorkItemUndoMenu', () => {
  it('is unavailable without deletes', () => {
    render(<WorkItemUndoMenu entries={[]} onUndo={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Undo delete' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('restores the chosen delete, but none that is being restored or cannot be', async () => {
    const onUndo = vi.fn();
    render(
      <WorkItemUndoMenu
        onUndo={onUndo}
        entries={[
          { id: '3', title: '"Report"', restoring: true },
          { id: '2', title: '"Login"', restoring: false },
          { id: '1', title: '"Sketches"', restoring: false, unavailable: 'Its area no longer exists.' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undo delete (3)' }));

    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['"Report" Restoring…', '"Login"', '"Sketches" Its area no longer exists.']);
    await userEvent.click(items[0]);
    await userEvent.click(items[2]);
    expect(onUndo).not.toHaveBeenCalled();
    await userEvent.click(items[1]);
    expect(onUndo.mock.calls).toEqual([['2']]);
  });
});
