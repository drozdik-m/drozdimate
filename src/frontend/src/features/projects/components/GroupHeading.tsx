import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import styles from './GroupHeading.module.scss';

export interface GroupHeadingProps {
  name: string;
  /** How many rows it holds, in words */
  count: string;
  collapsed: boolean;
  onToggle: () => void;
  /** The action that starts a new row, such as "Add work item" */
  addLabel: string;
  /** Read after `addLabel` by screen readers only */
  addContext?: string;
  onAdd: () => void;
}

/** The heading of a group of rows: collapses them and starts a new one */
export function GroupHeading({ name, count, collapsed, onToggle, addLabel, addContext, onAdd }: GroupHeadingProps) {
  return (
    <div className={styles.Root}>
      <h3 className={styles.Heading}>
        <button type="button" className={styles.Toggle} data-part="toggle" aria-expanded={!collapsed} onClick={onToggle}>
          {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          <span className={styles.Name}>{name}</span>
        </button>
      </h3>
      <span className={styles.Count}>{count}</span>
      <Button size="sm" variant="secondary" iconStart={<Plus />} className={styles.Add} data-part="add" onClick={onAdd}>
        {addLabel}
        {addContext && <span className={styles.SrOnly}> {addContext}</span>}
      </Button>
    </div>
  );
}
