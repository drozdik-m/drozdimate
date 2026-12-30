import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/numbers';
import { GroupHeading } from './GroupHeading';
import styles from './WorkItemAreaHeading.module.scss';

export interface WorkItemAreaHeadingProps {
  name: string;
  /** The items of the area on all levels */
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  onAdd: () => void;
  /** The `EffortSummary` of the area, also while it is collapsed */
  summary?: ReactNode;
}

const countText = (count: number) => (count === 0 ? 'No items yet' : count === 1 ? '1 item' : `${formatNumber(count)} items`);

/** The heading of an area: collapses its items, starts a new one and shows its total in the columns of the rows (research R-13) */
export function WorkItemAreaHeading({ name, count, summary, ...group }: WorkItemAreaHeadingProps) {
  return (
    <div className={styles.Root}>
      <GroupHeading {...group} name={name} count={countText(count)} addLabel="Add work item" addContext={`to ${name}`} />
      {summary}
    </div>
  );
}
