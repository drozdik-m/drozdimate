import { Check } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/lib/cx';
import { plainNumber } from '@/lib/numbers';
import styles from './MatrixField.module.scss';
import { MatrixTable, type MatrixTableProps } from './MatrixTable';

/** The place of a cell */
export interface MatrixValue<Row extends string, Column extends string> {
  row: Row;
  column: Column;
}

export interface MatrixFieldProps<Row extends string, Column extends string> extends Omit<MatrixTableProps<Row, Column>, 'renderCell'> {
  /** The picked cell, or `null` */
  value: MatrixValue<Row, Column> | null;
  /** A cell was picked, or the choice removed. Picking the same cell again does not call it */
  onValueChange: (value: MatrixValue<Row, Column> | null) => void;
  /** The button that removes the choice */
  removeLabel: string;
  disabled?: boolean;
  /** Below the grid */
  description?: ReactNode;
  className?: string;
}

/**
 * Picks one cell of a grid, which gives a value on both axes at once.
 * The grid is one tab stop: the arrow keys, Home and End move the focus, and only Enter, Space or a click picks.
 */
export function MatrixField<Row extends string, Column extends string>({
  value,
  onValueChange,
  removeLabel,
  disabled = false,
  description,
  className,
  ...table
}: MatrixFieldProps<Row, Column>) {
  const { rows, columns } = table;
  const rootRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<MatrixValue<Row, Column>>();
  const tabStop = focused ?? value ?? { row: rows.headings[0].value, column: columns.headings[0].value };

  const focusCell = (row: number, column: number) => rootRef.current?.querySelector<HTMLElement>(`[data-cell="${plainNumber(row)}-${plainNumber(column)}"]`)?.focus();

  const indexesOf = (cell: MatrixValue<Row, Column>) => ({
    row: rows.headings.findIndex((heading) => heading.value === cell.row),
    column: columns.headings.findIndex((heading) => heading.value === cell.column),
  });

  const moveFocus = (event: KeyboardEvent, cell: MatrixValue<Row, Column>) => {
    const { row, column } = indexesOf(cell);
    const last = columns.headings.length - 1;
    const targets: Partial<Record<string, readonly [number, number]>> = {
      ArrowUp: [row - 1, column],
      ArrowDown: [row + 1, column],
      ArrowLeft: [row, column - 1],
      ArrowRight: [row, column + 1],
      Home: [row, 0],
      End: [row, last],
    };
    const target = targets[event.key];
    if (target && !event.ctrlKey && !event.altKey && !event.metaKey) {
      // The page must not scroll, also at the edge of the grid, where there is no such cell
      event.preventDefault();
      focusCell(...target);
    }
  };

  const remove = () => {
    if (value) {
      // The button disappears with the choice
      const { row, column } = indexesOf(value);
      focusCell(row, column);
      onValueChange(null);
    }
  };

  return (
    <div ref={rootRef} className={cx(styles.Root, className)}>
      <MatrixTable
        {...table}
        renderCell={(cell, row, column) => {
          const place = { row: row.value, column: column.value };
          const { row: rowIndex, column: columnIndex } = indexesOf(place);
          const isPicked = value?.row === place.row && value.column === place.column;
          return (
            <button
              type="button"
              className={styles.Cell}
              data-cell={`${plainNumber(rowIndex)}-${plainNumber(columnIndex)}`}
              // A name has normal spaces, so it can be searched for
              aria-label={`${[row.name, column.name, column.note?.replace(/\u00a0/g, ' ')].filter(Boolean).join(', ')}: ${cell.label}`}
              aria-pressed={isPicked}
              disabled={disabled}
              tabIndex={tabStop.row === place.row && tabStop.column === place.column ? 0 : -1}
              onFocus={() => setFocused(place)}
              onKeyDown={(event) => moveFocus(event, place)}
              // A double click must not remove what the first one picked
              onClick={() => !isPicked && onValueChange(place)}
            >
              {cell.label}
              {isPicked && (
                <span className={styles.Mark}>
                  <Check aria-hidden="true" />
                </span>
              )}
            </button>
          );
        }}
      />
      {value && !disabled && (
        <Button size="sm" variant="ghost" className={styles.Remove} onClick={remove}>
          {removeLabel}
        </Button>
      )}
      {description && <div className={styles.Description}>{description}</div>}
    </div>
  );
}
