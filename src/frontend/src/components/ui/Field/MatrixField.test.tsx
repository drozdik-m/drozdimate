import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MatrixField, type MatrixFieldProps, type MatrixValue } from './MatrixField';
import { MatrixTable, type MatrixAxis } from './MatrixTable';

type Row = 'top' | 'middle' | 'bottom';
type Column = 'left' | 'right';

const rows: MatrixAxis<Row> = {
  title: 'Height',
  description: 'above the ground',
  headings: [
    { value: 'top', name: 'Top', detail: '3 m', explanation: 'Under the roof.' },
    { value: 'middle', name: 'Middle', detail: '2 m', explanation: 'In between.' },
    { value: 'bottom', name: 'Bottom', detail: '1 m', explanation: 'On the ground.' },
  ],
};

const columns: MatrixAxis<Column> = {
  title: 'Side',
  description: 'as you enter',
  headings: [
    { value: 'left', name: 'Left', detail: '10 %', explanation: 'By the window.' },
    { value: 'right', name: 'Right', detail: '20 %', note: 'about 5 MH', explanation: 'By the door.' },
  ],
};

const table = {
  label: 'Place',
  rows,
  columns,
  cellOf: (row: Row, column: Column) => (row === 'top' && column === 'right' ? ({ tone: 'high', label: 'High' } as const) : ({ tone: 'low', label: 'Low' } as const)),
};

function renderField(initial: MatrixValue<Row, Column> | null = null, props: Partial<MatrixFieldProps<Row, Column>> = {}) {
  const onValueChange = vi.fn();
  function Demo() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <button type="button">Before</button>
        <MatrixField
          {...table}
          removeLabel="Remove place"
          {...props}
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
        <button type="button">After</button>
      </>
    );
  }
  render(<Demo />);
  return { onValueChange };
}

const cell = (name: string) => screen.getByRole('button', { name });
const remove = () => screen.queryByRole('button', { name: 'Remove place' });

describe('MatrixField', () => {
  it('names every cell in full and has headings on both axes', () => {
    renderField();
    const grid = screen.getByRole('table', { name: 'Place' });

    expect(within(grid).getByRole('columnheader', { name: /^Right ?, 20 % about 5\sMH/ })).toBeInTheDocument();
    expect(within(grid).getByRole('rowheader', { name: /^Bottom ?, 1 m/ })).toBeInTheDocument();
    expect(cell('Top, Right, about 5 MH: High')).toHaveAttribute('aria-pressed', 'false');
    expect(cell('Bottom, Left: Low')).toHaveAttribute('aria-pressed', 'false');
  });

  it('picks a cell and replaces it by another click', async () => {
    const { onValueChange } = renderField();
    await userEvent.click(cell('Top, Left: Low'));
    await userEvent.click(cell('Middle, Left: Low'));

    expect(onValueChange.mock.calls).toEqual([[{ row: 'top', column: 'left' }], [{ row: 'middle', column: 'left' }]]);
    expect(screen.getAllByRole('button', { pressed: true })).toEqual([cell('Middle, Left: Low')]);
  });

  it('keeps the choice on a double click', async () => {
    const { onValueChange } = renderField();
    await userEvent.dblClick(cell('Top, Left: Low'));

    expect(onValueChange).toHaveBeenCalledOnce();
    expect(cell('Top, Left: Low')).toHaveAttribute('aria-pressed', 'true');
  });

  it('removes the choice below the grid, and the focus stays in the grid', async () => {
    const { onValueChange } = renderField({ row: 'middle', column: 'left' });
    await userEvent.click(remove() as HTMLElement);

    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(remove()).not.toBeInTheDocument();
    expect(cell('Middle, Left: Low')).toHaveFocus();
  });

  it.each([
    [null, 'Top, Left: Low'],
    [{ row: 'bottom', column: 'left' } as const, 'Bottom, Left: Low'],
  ])('is one tab stop: with %j the cell "%s"', (value, name) => {
    renderField(value);
    const reachable = within(screen.getByRole('table')).getAllByRole('button').filter((button) => button.hasAttribute('data-cell') && button.tabIndex === 0);

    expect(reachable).toEqual([cell(name)]);
  });

  it.each([
    ['{ArrowDown}', 'Bottom, Left: Low'],
    ['{ArrowUp}', 'Top, Left: Low'],
    ['{ArrowRight}', 'Middle, Right, about 5 MH: Low'],
    ['{ArrowRight}{ArrowLeft}', 'Middle, Left: Low'],
    ['{End}', 'Middle, Right, about 5 MH: Low'],
    ['{End}{Home}', 'Middle, Left: Low'],
    // It does not wrap around
    ['{ArrowLeft}', 'Middle, Left: Low'],
    ['{ArrowDown}{ArrowDown}', 'Bottom, Left: Low'],
    ['{ArrowUp}{ArrowUp}{ArrowUp}', 'Top, Left: Low'],
    ['{End}{ArrowRight}', 'Middle, Right, about 5 MH: Low'],
  ])('moves the focus with %s and picks nothing', async (keys, name) => {
    const { onValueChange } = renderField({ row: 'middle', column: 'left' });
    cell('Middle, Left: Low').focus();
    await userEvent.keyboard(keys);

    expect(cell(name)).toHaveFocus();
    expect(cell(name)).toHaveAttribute('tabindex', '0');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', ' '])('picks the focused cell with %j', async (key) => {
    const { onValueChange } = renderField({ row: 'middle', column: 'left' });
    cell('Middle, Left: Low').focus();
    await userEvent.keyboard(`{ArrowUp}{ArrowRight}${key}`);

    expect(onValueChange.mock.calls).toEqual([[{ row: 'top', column: 'right' }]]);
  });

  it('explains the headings of an axis', async () => {
    renderField();
    await userEvent.click(cell('Explain Side'));

    expect(await screen.findByRole('dialog', { name: 'Side explained' })).toHaveTextContent('Left, 10 %By the window.Right, 20 %By the door.');
  });

  it('cannot be changed while disabled', async () => {
    const { onValueChange } = renderField({ row: 'middle', column: 'left' }, { disabled: true });
    await userEvent.click(cell('Top, Left: Low'));

    expect(onValueChange).not.toHaveBeenCalled();
    expect(remove()).not.toBeInTheDocument();
    expect(cell('Middle, Left: Low')).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('MatrixTable', () => {
  it('shows the levels as text, without anything to pick', () => {
    render(<MatrixTable {...table} />);

    expect(screen.getAllByRole('cell', { name: 'Low' })).toHaveLength(5);
    expect(screen.getByRole('cell', { name: 'High' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Low|High/ })).not.toBeInTheDocument();
  });

  it('has one icon beside the title of the rows instead of one for each axis', () => {
    render(<MatrixTable {...table} info={<button type="button">Explain</button>} />);

    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual(['Side: as you enter', 'Left, 10 % By the window.', 'Right, 20 % about 5 MH By the door.']);
    expect(screen.getAllByRole('rowheader').map(({ textContent }) => textContent)).toEqual(['Top, 3 m Under the roof.', 'Middle, 2 m In between.', 'Bottom, 1 m On the ground.']);
    expect(screen.getByRole('button', { name: 'Explain' }).closest('td')).toHaveTextContent('Height: above the groundExplain');
    expect(screen.queryByRole('button', { name: /^Explain \w/ })).not.toBeInTheDocument();
  });

  it('has no icons for paper, and keeps the explanations in the headings', () => {
    render(<MatrixTable {...table} info={null} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('rowheader')[0]).toHaveTextContent('Top, 3 m Under the roof.');
  });
});
