import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './RiskRows.module.scss';

/** The list of risks: sets the sizes of all rows once, by the space it gets */
export function RiskRows(props: Omit<SortableTreeRootProps, 'className' | 'maxDepth' | 'semantics'>) {
  return (
    <div className={styles.Container}>
      <SortableTree.Root {...props} maxDepth={1} className={styles.Root} />
    </div>
  );
}
