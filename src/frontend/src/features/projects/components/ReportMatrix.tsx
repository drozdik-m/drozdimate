import { MatrixTable } from '@/components/ui/Field';
import { formatNumber } from '@/lib/numbers';
import type { MatrixBlock } from '../export/blocks';
import { exportTexts } from '../export/exportTexts';
import { riskCellOf } from '../risks/riskMatrix';
import styles from './ReportMatrix.module.scss';

export type ReportMatrixProps = Pick<MatrixBlock, 'label' | 'rows' | 'columns' | 'countOf'>;

/** More are a number, because nobody can point at a cell on paper to count them */
const maxDots = 5;

/** The risk matrix with the risks as dots. The level stands in each cell as a word, so it can be read in black and white (017 FR-027) */
export function ReportMatrix({ label, rows, columns, countOf }: ReportMatrixProps) {
  return (
    <div className={styles.Root}>
      <MatrixTable
        label={label}
        rows={rows}
        columns={columns}
        info={null}
        cellOf={(likelihood, impact) => ({ ...riskCellOf(likelihood, impact), isPale: countOf(likelihood, impact) === 0 })}
        renderCell={(cell, row, column) => {
          const count = countOf(row.value, column.value);
          return (
            <span className={styles.Cell}>
              {count > 0 && (
                <>
                  <span className={styles.Risks} aria-hidden="true">
                    {count > maxDots ? formatNumber(count) : Array.from({ length: count }, (_, index) => <span key={index} className={styles.Dot} />)}
                  </span>
                  <span className={styles.SrOnly}>{exportTexts.risks(count)}, </span>
                </>
              )}
              <span>{cell.label}</span>
            </span>
          );
        }}
      />
    </div>
  );
}
