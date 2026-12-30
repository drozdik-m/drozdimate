import { CircleAlert, CircleCheck } from 'lucide-react';
import { cx } from '@/lib/cx';
import { formatPercent } from '@/lib/numbers';
import styles from './AreaShareTotal.module.scss';

export interface AreaShareTotalProps {
  /** The total of the stored shares, in whole percent */
  shareTotal: number;
  /** The stored shares total exactly 100 % */
  sharesComplete: boolean;
  /** The total with the unsaved share changes of the rows; leave it out when no row changed a share */
  previewTotal?: number;
}

/** The text for a total: complete at 100 %, otherwise how much is missing or over */
function shareTotalText(total: number): string {
  if (total === 100) {
    return 'Shares total 100 %';
  }
  return total < 100 ? `Shares total ${formatPercent(total)}, ${formatPercent(100 - total)} missing` : `Shares total ${formatPercent(total)}, ${formatPercent(total - 100)} over`;
}

/**
 * The share total of the stored areas, said in words and marked with an icon, never by color alone (FR-013, FR-014).
 * Totals other than 100 % are allowed, so rows can be saved one at a time.
 */
export function AreaShareTotal({ shareTotal, sharesComplete, previewTotal }: AreaShareTotalProps) {
  const Icon = sharesComplete ? CircleCheck : CircleAlert;

  return (
    <div role="status" className={cx(styles.Root, sharesComplete ? styles.complete : styles.incomplete)}>
      <Icon className={styles.Icon} aria-hidden="true" />
      <p className={styles.Text}>
        <span className={styles.Total}>{shareTotalText(shareTotal)}</span>
        {previewTotal !== undefined && <span className={styles.Preview}>With unsaved changes: {formatPercent(previewTotal)}</span>}
      </p>
    </div>
  );
}
