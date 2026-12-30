import type { CSSProperties } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/lib/cx';
import { plainNumber } from '@/lib/numbers';
import type { TableBar, TableBlock, TableCell } from '../export/blocks';
import { plainText } from '../export/plainText';
import styles from './ReportTable.module.scss';

export type ReportTableProps = Pick<TableBlock, 'label' | 'columns' | 'rows'>;

/** A real table, so a browser repeats its headings on every page. On a narrow screen it scrolls inside itself, on paper it never does */
export function ReportTable({ label, columns, rows }: ReportTableProps) {
  return (
    // A scrollable region must be reachable by keyboard
    <div className={styles.Container} tabIndex={0} role="region" aria-label={label}>
      <table className={cx(styles.Table, !columns.some(({ isNumber }) => isNumber) && styles.OnlyText)}>
        <thead>
          <tr>
            {columns.map(({ name, isNumber }) => (
              <th key={name} scope="col" className={cx(isNumber && styles.Number)}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, kind, cells }) => (
            <tr key={key} className={cx(kind && styles[kind])}>
              {cells.map((cell, index) => {
                const { name, isNumber } = columns[index];
                return index === 0 ? (
                  <th key={name} scope="row">
                    <CellContent {...cell} />
                  </th>
                ) : (
                  <td key={name} className={cx(isNumber && styles.Number)}>
                    <CellContent {...cell} isNumber={isNumber} />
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

function CellContent({ text, note, badge, bar, isNumber = false }: TableCell & { isNumber?: boolean }) {
  const badgeElement = badge && (
    <Badge tone={badge.tone} className={styles.Badge}>
      {badge.text}
    </Badge>
  );
  return (
    <>
      {/* The numbers of a column stay in line at its end */}
      {isNumber && badgeElement} {plainText(text)} {!isNumber && badgeElement}
      {note && <span className={styles.Note}>{plainText(note)}</span>}
      {bar && <Bar {...bar} />}
    </>
  );
}

/** The numbers it shows stand in the same row, so it is hidden from assistive technology */
function Bar({ from, to, mark, tone }: TableBar) {
  const percent = (value: number) => `${plainNumber(value)}%`;
  // CSSProperties does not know custom properties
  const position = { '--from': percent(from), '--to': percent(to), '--mark': percent(mark) } as CSSProperties;
  return <span className={cx(styles.Bar, tone && styles[tone])} style={position} aria-hidden="true" />;
}
