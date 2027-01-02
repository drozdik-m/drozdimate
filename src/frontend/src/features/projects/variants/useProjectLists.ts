import { useMemo } from 'react';
import type { Risk } from '../api';
import { loadableOf, type Loadable } from '../api/loadable';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import { presentRows } from '../changes/presentRows';
import { useRisksView } from '../risks/useRisksView';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import type { WorkItemQueue } from '../workItems/workItemQueue';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import type { ProjectLists } from './variantNumbers';

/** Risks that name their work items as the list of work items does. Rows are known by their keys, links by the ids of the server */
export const withItemKeys = (risks: readonly Risk[], workItemQueue: Pick<WorkItemQueue, 'keyOf' | 'currentIdOf'>): readonly Risk[] =>
  risks.map((risk) => (risk.workItemId === null ? risk : { ...risk, workItemId: workItemQueue.keyOf(workItemQueue.currentIdOf(risk.workItemId)) }));

/** All entries of a project with the changes on their way, to calculate with. The lists stay the same objects while nothing changes */
export function useProjectLists(projectId: string): Loadable<{ lists: ProjectLists }> {
  const workItemQueue = useWorkItemQueue();
  const { query: workItems, view: workItemsView } = useWorkItemsView(projectId);
  const { query: risks, view: risksView } = useRisksView(projectId);
  const { query: boundaries, view: boundariesView } = useBoundariesView(projectId);

  const lists = useMemo(
    () =>
      workItemsView &&
      risksView &&
      boundariesView && {
        workItems: presentRows(workItemsView),
        risks: withItemKeys(presentRows(risksView), workItemQueue),
        boundaries: presentRows(boundariesView),
      },
    [workItemsView, risksView, boundariesView, workItemQueue],
  );
  return loadableOf(lists && { lists }, [workItems, risks, boundaries]);
}
