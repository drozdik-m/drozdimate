import type { FiguresBlock } from '../export/blocks';
import styles from './ReportFigures.module.scss';

export type ReportFiguresProps = Pick<FiguresBlock, 'figures'>;

/** The numbers a report is about, large and side by side. They look like the final numbers of the Summary */
export function ReportFigures({ figures }: ReportFiguresProps) {
  return (
    <dl className={styles.Root}>
      {figures.map(({ name, number, unit, range }) => (
        <div key={name} className={styles.Figure}>
          <dt className={styles.Name}>{name}</dt>
          <dd className={styles.Number}>
            {number} <span className={styles.Unit}>{unit}</span>
          </dd>
          <dd className={styles.Range}>{range}</dd>
        </div>
      ))}
    </dl>
  );
}
