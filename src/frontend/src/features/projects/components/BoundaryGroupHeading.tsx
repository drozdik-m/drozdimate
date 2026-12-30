import { formatNumber } from '@/lib/numbers';
import type { BoundaryType } from '../api';
import { textsOf } from '../boundaries/boundaryTypes';
import styles from './BoundaryGroupHeading.module.scss';
import { GroupHeading } from './GroupHeading';

export interface BoundaryGroupHeadingProps {
  type: BoundaryType;
  /** How many boundaries the group holds */
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  onAdd: () => void;
}

/** The heading of a group of boundaries, with what belongs into it (FR-011) */
export function BoundaryGroupHeading({ type, count, ...group }: BoundaryGroupHeadingProps) {
  const { heading, explanation, noun } = textsOf(type);
  const countText = count === 0 ? `No ${noun}s yet` : count === 1 ? `1 ${noun}` : `${formatNumber(count)} ${noun}s`;

  return (
    <div className={styles.Root}>
      <GroupHeading {...group} name={heading} count={countText} addLabel={`Add ${noun}`} />
      <p className={styles.Explanation}>{explanation}</p>
    </div>
  );
}
