import type { ReactNode } from 'react';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import { formatNumber, formatPercent, withUnit } from '@/lib/numbers';
import { expectedText, rangeText, type EffortRange } from '../estimation/effort';
import styles from './EffortSummary.module.scss';

export interface EffortSummaryProps {
  /** `area` fits into the grid of a `WorkItemAreaHeading`; `project` is one line that names the confidence */
  kind: 'area' | 'project';
  /** What the note is about, such as the name of the area */
  name: string;
  /** Items without children; there is at least one */
  leafCount: number;
  missingCount: number;
  expected: number;
  range?: EffortRange;
  /** The confidence of the range in percent, for the project */
  confidence?: number;
  /** Explains the total behind an (i) icon */
  note?: ReactNode;
}

/** The expected effort of an area or the project, its range, and how many items have no estimate (FR-015, FR-024) */
export function EffortSummary({ kind, name, leafCount, missingCount, expected, range, confidence, note }: EffortSummaryProps) {
  const isNothingEstimated = missingCount === leafCount;
  const info = note && (
    <Popover label={`About the total of ${name}`} trigger={<InfoTrigger label={`About the total of ${name}`} className={styles.Info} />}>
      {note}
    </Popover>
  );

  if (isNothingEstimated) {
    return (
      <div className={cx(styles.Root, kind === 'area' && styles.area)}>
        <span className={styles.Details}>Nothing estimated</span>
        {info}
      </div>
    );
  }

  const rangeAt = range && `${withUnit(rangeText(expected, range), 'MH')}${confidence === undefined ? '' : ` at ${formatPercent(confidence)}`}`;
  const missing = missingCount > 0 && `${formatNumber(missingCount)} of ${formatNumber(leafCount)} not estimated`;

  return (
    <div className={cx(styles.Root, kind === 'area' && styles.area)}>
      <span className={styles.Expected}>
        {withUnit(expectedText(expected), 'MH')}
        <span className={cx(kind === 'area' && styles.SrOnly)}> expected</span>
      </span>
      {info}
      {(rangeAt || missing) && (
        <span className={styles.Details}>
          {rangeAt && <span>{rangeAt}</span>}
          {missing && <span>{missing}</span>}
        </span>
      )}
    </div>
  );
}
