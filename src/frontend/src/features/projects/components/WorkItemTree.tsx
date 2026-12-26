import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './WorkItemTree.module.scss';

/**
 * The tree of work items: sets the indent and the column widths once, by the space it gets, so every row of every area lines up.
 * Its groups are tables, whose rows have the item, its numbers and its actions as cells (research R-12).
 */
export function WorkItemTree(props: Omit<SortableTreeRootProps, 'className' | 'semantics'>) {
  return (
    <div className={styles.Container}>
      <SortableTree.Root {...props} semantics="table" className={styles.Tree} />
    </div>
  );
}
