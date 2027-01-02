import { SortableTree, type SortableTreeRootProps } from '@/components/ui/SortableTree';
import styles from './BoundaryGroups.module.scss';

export interface BoundaryGroupsProps extends Omit<SortableTreeRootProps, 'className' | 'maxDepth' | 'semantics'> {
  /** The project has modules, so its rows have a place for them */
  modules?: boolean;
}

/** The lists of boundaries: sets the sizes of all rows once, by the space it gets */
export function BoundaryGroups({ modules = false, ...props }: BoundaryGroupsProps) {
  return (
    <div className={styles.Container} data-modules={modules || undefined}>
      <SortableTree.Root {...props} maxDepth={1} className={styles.Root} />
    </div>
  );
}
