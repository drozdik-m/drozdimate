import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './BoundaryGroups.module.scss';

/** The lists of boundaries: sets the sizes of all rows once, by the space it gets */
export function BoundaryGroups(props: Omit<SortableTreeRootProps, 'className' | 'maxDepth' | 'semantics'>) {
  return (
    <div className={styles.Container}>
      <SortableTree.Root {...props} maxDepth={1} className={styles.Root} />
    </div>
  );
}
