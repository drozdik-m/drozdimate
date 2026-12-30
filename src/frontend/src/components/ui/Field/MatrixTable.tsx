import type { ReactNode } from 'react';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import styles from './MatrixTable.module.scss';

/** One row or column */
export interface MatrixHeading<Value extends string = string> {
  value: Value;
  name: string;
  /** Beside the name at every width, such as "10 %" */
  detail: string;
  /** What it means here, such as "about 253 MH" */
  note?: string;
  explanation: string;
}

export interface MatrixAxis<Value extends string = string> {
  /** What the axis measures, such as "Likelihood" */
  title: string;
  /** After the title, such as "during this project" */
  description: string;
  headings: readonly MatrixHeading<Value>[];
}

/** How a cell looks. The label repeats in words what the color says */
export interface MatrixCell {
  tone: 'low' | 'medium' | 'high';
  label: string;
  /** For a cell that has nothing in it. Its color is weaker, its label is not */
  isPale?: boolean;
}

export interface MatrixTableProps<Row extends string, Column extends string> {
  /** Names the table for screen readers */
  label: string;
  /** From top to bottom */
  rows: MatrixAxis<Row>;
  /** From left to right */
  columns: MatrixAxis<Column>;
  cellOf: (row: Row, column: Column) => MatrixCell;
  /** Shows a cell as something else than its label, such as a button */
  renderCell?: (cell: MatrixCell, row: MatrixHeading<Row>, column: MatrixHeading<Column>) => ReactNode;
  /** One (i) icon beside the title of the rows, for a note that explains the whole matrix. Without it, each axis has its own, and `null` leaves out all icons, such as for paper */
  info?: ReactNode;
}

/**
 * A grid of colored cells with a title and headings on both axes, for reading. `MatrixField` picks one of its cells.
 * Explanations stand in the headings of a wide table. A narrow one opens them from an (i) beside the title of the axis.
 */
export function MatrixTable<Row extends string, Column extends string>({
  label,
  rows,
  columns,
  cellOf,
  renderCell,
  info,
}: MatrixTableProps<Row, Column>) {
  return (
    <div className={styles.Container}>
      <table className={cx(styles.Table, info !== undefined && styles.WithInfo)}>
        <caption className={styles.SrOnly}>{label}</caption>
        <thead>
          <tr>
            <td rowSpan={2} className={styles.RowsTitle}>
              <AxisTitle axis={rows} info={info === undefined ? <Explanations axis={rows} /> : info} />
            </td>
            <th scope="colgroup" colSpan={columns.headings.length} className={styles.ColumnsTitle}>
              <AxisTitle axis={columns} info={info === undefined && <Explanations axis={columns} />} />
            </th>
          </tr>
          <tr>
            {columns.headings.map((column) => (
              <th key={column.value} scope="col" className={styles.ColumnHeading}>
                <HeadingText heading={column} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.headings.map((row) => (
            <tr key={row.value}>
              <th scope="row" className={styles.RowHeading}>
                <HeadingText heading={row} />
              </th>
              {columns.headings.map((column) => {
                const cell = cellOf(row.value, column.value);
                return (
                  <td key={column.value} className={cx(styles.Cell, styles[cell.tone], cell.isPale && styles.Pale)}>
                    {renderCell ? renderCell(cell, row, column) : <span className={styles.Label}>{cell.label}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AxisTitle({ axis: { title, description }, info }: { axis: MatrixAxis; info: ReactNode }) {
  return (
    <span className={styles.Title}>
      <span className={styles.TitleName}>
        {title}
        <span className={styles.SrOnly}>:</span>
      </span>{' '}
      <span className={styles.TitleDescription}>{description}</span>
      {info && <span className={styles.TitleInfo}>{info}</span>}
    </span>
  );
}

function Explanations({ axis: { title, headings } }: { axis: MatrixAxis }) {
  return (
    <Popover label={`${title} explained`} trigger={<InfoTrigger label={`Explain ${title}`} />}>
      <dl className={styles.Explanations}>
        {headings.map(({ value, name, detail, explanation }) => (
          <div key={value}>
            <dt>
              {name}, {detail}
            </dt>
            <dd>{explanation}</dd>
          </div>
        ))}
      </dl>
    </Popover>
  );
}

function HeadingText({ heading: { name, detail, note, explanation } }: { heading: MatrixHeading }) {
  return (
    <>
      <span className={styles.Name}>
        {name}
        <span className={styles.SrOnly}>,</span> <span className={styles.Detail}>{detail}</span>
      </span>
      {note && <span className={styles.Note}> {note}</span>}
      <span className={styles.Explanation}> {explanation}</span>
    </>
  );
}
