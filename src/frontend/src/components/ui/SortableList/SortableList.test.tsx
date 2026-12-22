import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SortableList, type SortableListRootProps } from './SortableList';

interface Row {
  id: string;
  name: string;
  locked?: boolean;
}

const rows: Row[] = [
  { id: 'analysis', name: 'Analysis' },
  { id: 'design', name: 'Design', locked: true },
  { id: 'delivery', name: 'Delivery' },
];

// dnd-kit measures the layout and animates the drop, which jsdom cannot do. Dragging, Escape and
// "no move without a change" are tested in the browser by the stories' play functions
function List(props: Partial<SortableListRootProps<Row>>) {
  return (
    <SortableList.Root items={rows} label="Areas" getItemLabel={(row) => row.name} onMove={vi.fn()} {...props}>
      {(row, index) => (
        <SortableList.Item key={row.id} id={row.id} index={index} disabled={row.locked}>
          <SortableList.Handle />
          {row.name}
        </SortableList.Item>
      )}
    </SortableList.Root>
  );
}

describe('SortableList', () => {
  it('is a named list with one item per entry, in the given order', () => {
    render(<List />);

    const list = screen.getByRole('list', { name: 'Areas' });
    expect(Array.from(list.querySelectorAll('li')).map((item) => item.textContent)).toEqual(['Analysis', 'Design', 'Delivery']);
  });

  it('names each handle after its item and links the instructions to it', () => {
    render(<List />);

    const handle = screen.getByRole('button', { name: 'Move Delivery' });
    expect(handle).toHaveAccessibleDescription(expect.stringContaining('press Space or Enter on its handle'));
  });

  it('keeps a disabled handle focusable and marks it disabled', () => {
    render(<List />);

    const handle = screen.getByRole('button', { name: 'Move Design' });
    handle.focus();

    expect(handle).toHaveFocus();
    expect(handle).toHaveAttribute('aria-disabled', 'true');
  });

  it('disables every handle when the whole list is disabled', () => {
    render(<List disabled />);

    for (const handle of screen.getAllByRole('button', { name: /^Move / })) {
      expect(handle).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('follows a new order from the caller without losing its items', () => {
    const { rerender } = render(<List />);

    rerender(<List items={[rows[2]!, rows[0]!, rows[1]!]} />);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Delivery', 'Analysis', 'Design']);
  });
});
