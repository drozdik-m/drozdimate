import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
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

const countText = (count: number) => (count === 0 ? 'No items yet' : count === 1 ? '1 item' : `${count.toLocaleString('en')} items`);

/** The heading of an area: collapses its items, starts a new one and shows its total in the columns of the rows (research R-13) */
export function WorkItemAreaHeading({ name, count, collapsed, onToggle, onAdd, summary }: WorkItemAreaHeadingProps) {
  return (
    <div className={styles.Root}>
      <div className={styles.Area}>
        <h3 className={styles.Heading}>
          <button type="button" className={styles.Toggle} aria-expanded={!collapsed} onClick={onToggle}>
            {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
            <span className={styles.Name}>{name}</span>
          </button>
        </h3>
        <span className={styles.Count}>{countText(count)}</span>
        <Button size="sm" variant="secondary" iconStart={<Plus />} className={styles.Add} data-part="add" onClick={onAdd}>
          Add work item<span className={styles.SrOnly}> to {name}</span>
        </Button>
      </div>
      {summary}
    </div>
  );
}
