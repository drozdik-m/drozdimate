import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './RiskRows.module.scss';

export interface RiskRowsProps extends Omit<SortableTreeRootProps, 'className' | 'maxDepth' | 'semantics'> {
  /** The project has modules, so its rows have a place for them */
  modules?: boolean;
}

/** The list of risks: sets the sizes of all rows once, by the space it gets */
export function RiskRows({ modules = false, ...props }: RiskRowsProps) {
  return (
    <div className={styles.Container} data-modules={modules || undefined}>
      <SortableTree.Root {...props} maxDepth={1} className={styles.Root} />
    </div>
  );
}
