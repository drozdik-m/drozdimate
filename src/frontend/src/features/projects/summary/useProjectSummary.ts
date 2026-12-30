import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectAreasQuery, projectDocumentsQuery, projectQuery } from '../api';
import { loadableOf } from '../api/loadable';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import { useQueueState } from '../changes/useQueueState';
import { useUnknownAreas } from '../hooks/useUnknownAreas';
import { useRiskQueue } from '../risks/risksContext';
import { useRisksView } from '../risks/useRisksView';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { summarize } from './projectSummary';

/**
 * The parts of the Summary, calculated from the lists as they are on screen in their sections, with the changes on their way (015 FR-004).
 * Each part has a state of its own, so one that fails leaves the others alone (R-06).
 */
export function useProjectSummary(projectId: string) {
  const workItemQueue = useWorkItemQueue();
  const riskQueue = useRiskQueue();
  const boundaryQueue = useBoundaryQueue();
  const isWorkItemQueueGone = useQueueState(workItemQueue, (state) => state.isProjectGone);
  const isRiskQueueGone = useQueueState(riskQueue, (state) => state.isProjectGone);
  const isBoundaryQueueGone = useQueueState(boundaryQueue, (state) => state.isProjectGone);

  // The project is loaded before any of its sections
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const areas = useQuery(projectAreasQuery(projectId));
  const documents = useQuery(projectDocumentsQuery(projectId));
  const { query: workItems, view: workItemsView } = useWorkItemsView(projectId);
  const { query: risks, view: risksView } = useRisksView(projectId);
  const { query: boundaries, view: boundariesView } = useBoundariesView(projectId);
  useUnknownAreas(projectId, workItems.data, areas.data?.items);

  const areaData = areas.data;
  const documentItems = documents.data?.items;
  const summary = useMemo(() => {
    // Rows of entries that are gone stay in their section for copying their text, but count no more
    const present = <T extends { id: string }>(view: { items: readonly T[]; statuses: ReadonlyMap<string, { isGone: boolean }> }) =>
      view.items.filter(({ id }) => !view.statuses.get(id)?.isGone);

    return summarize({
      project,
      areas: areaData,
      workItems: workItemsView && { ...workItemsView, idOf: (key) => workItemQueue.idOf(key) },
      risks: risksView && { items: present(risksView), idOf: (key) => riskQueue.idOf(key) },
      boundaries: boundariesView && { items: present(boundariesView), idOf: (key) => boundaryQueue.idOf(key) },
      documents: documentItems,
    });
  }, [project, areaData, documentItems, workItemsView, risksView, boundariesView, workItemQueue, riskQueue, boundaryQueue]);

  const unknown = [areas, workItems, risks, boundaries, documents].filter((query) => query.data === undefined);

  return {
    project,
    /** What is known, for the to-dos and for texts that do without a part */
    summary,
    /** `undefined` while they are not known */
    areas: areaData,
    /** Whether everything is there that the to-dos check */
    checks: loadableOf(unknown.length === 0 ? {} : undefined, unknown),
    isProjectGone: isWorkItemQueueGone || isRiskQueueGone || isBoundaryQueueGone,
    estimate: loadableOf(summary.estimate, [workItems]),
    riskRange: loadableOf(summary.riskRange, [workItems, risks]),
    table: loadableOf(summary.table, [areas, workItems]),
    workItemsThatStandOut: loadableOf(summary.workItemsThatStandOut, [areas, workItems]),
    risksThatStandOut: loadableOf(summary.risksThatStandOut, [workItems, risks]),
    risks: loadableOf(summary.risks, [risks]),
    reserve: loadableOf(summary.reserve, [workItems, risks]),
    boundaries: loadableOf(summary.boundaries && { items: summary.boundaries }, [boundaries]),
  };
}
