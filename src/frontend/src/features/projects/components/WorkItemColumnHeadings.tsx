import { memo } from 'react';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { estimateFields, estimateLabels, type EstimateField } from '../estimation/estimate';
import { ColumnNote } from '../estimation/notes';
import styles from './WorkItemColumnHeadings.module.scss';

export interface WorkItemColumnHeadingsProps {
  projectId: string;
  /** The project has modules, so the rows have a place for them */
  modules?: boolean;
}

const columns: readonly (EstimateField | 'expected')[] = [...estimateFields, 'expected'];

/**
 * The names of the columns above the rows of an area, as the `row` for `SortableTree`'s `columnHeadings`.
 * Each number column says its unit and has a note. A narrow list has two columns, as its rows do.
 * Memoized, because every keystroke in the page would render it in all areas otherwise.
 */
export const WorkItemColumnHeadings = memo(function WorkItemColumnHeadings({ projectId, modules = false }: WorkItemColumnHeadingsProps) {
  return (
    <div role="row" className={styles.Row}>
      <div role="columnheader" className={styles.Item}>
        Work item
      </div>
      {modules && (
        <div role="columnheader" className={styles.Module}>
          Module
        </div>
      )}
      {columns.map((column) => {
        const name = column === 'expected' ? 'Expected' : estimateLabels[column];
        return (
          <div key={column} role="columnheader" aria-label={`${name}, in man-hours`} className={styles.Number} data-column={column}>
            <span>{name}</span>
            <span className={styles.Unit}>MH</span>
            {/* Covers the whole heading, so the small sign is easy to hit */}
            <Popover label={`About ${name}`} trigger={<InfoTrigger label={`About ${name}`} className={styles.Info} />}>
              <ColumnNote column={column} projectId={projectId} />
            </Popover>
          </div>
        );
      })}
      <div role="columnheader" className={styles.Actions}>
        <span className={styles.SrOnly}>Actions</span>
      </div>
    </div>
  );
});
