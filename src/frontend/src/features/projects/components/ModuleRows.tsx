import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './ModuleRows.module.scss';

/** The list of modules: sets the sizes of all rows once, by the space it gets */
export function ModuleRows(props: Omit<SortableTreeRootProps, 'className' | 'maxDepth' | 'semantics'>) {
  return (
    <div className={styles.Container}>
      <SortableTree.Root {...props} maxDepth={1} className={styles.Root} />
    </div>
  );
}
