import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './WorkItemTree.module.scss';

/** The tree of work items: sets the indent and the column widths once, by the space it gets, so every row of every area lines up */
export function WorkItemTree(props: Omit<SortableTreeRootProps, 'className'>) {
  return (
    <div className={styles.Container}>
      <SortableTree.Root {...props} className={styles.Tree} />
    </div>
  );
}
