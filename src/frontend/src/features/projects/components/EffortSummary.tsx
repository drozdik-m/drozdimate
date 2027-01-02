import type { ReactNode } from 'react';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import { formatNumber, formatPercent, withUnit } from '@/lib/numbers';
import { expectedText, rangeText, type EffortRange } from '../estimation/effort';
import styles from './EffortSummary.module.scss';
import { NameLabel } from './NameLabel';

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
  /** The chosen variant, whose numbers these are. An area names it for screen readers only. Left out for all work */
  variantName?: string;
  /** Explains the total behind an (i) icon */
  note?: ReactNode;
}

/** The expected effort of an area or the project, its range, and how many items have no estimate (FR-015, FR-024) */
export function EffortSummary({ kind, name, leafCount, missingCount, expected, range, confidence, variantName, note }: EffortSummaryProps) {
  const isNothingEstimated = missingCount === leafCount;
  const inVariant = variantName !== undefined && (
    <>
      {' '}
      in <NameLabel>{variantName}</NameLabel>
    </>
  );
  const info = note && (
    <Popover label={`About the total of ${name}`} trigger={<InfoTrigger label={`About the total of ${name}`} className={styles.Info} />}>
      {note}
    </Popover>
  );

  if (isNothingEstimated) {
    return (
      <div className={cx(styles.Root, kind === 'area' && styles.area)}>
        <span className={styles.Details}>
          Nothing estimated
          {inVariant && <span className={cx(kind === 'area' ? styles.SrOnly : styles.Variant)}>{inVariant}</span>}
        </span>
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
        <span className={cx(kind === 'area' ? styles.SrOnly : styles.Variant)}>
          {' '}
          expected{inVariant}
        </span>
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
