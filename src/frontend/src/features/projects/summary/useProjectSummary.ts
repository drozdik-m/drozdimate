import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectAreasQuery, projectDocumentsQuery, projectQuery } from '../api';
import { loadableOf } from '../api/loadable';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import { presentRows } from '../changes/presentRows';
import { useQueueState } from '../changes/useQueueState';
import { useUnknownAreas } from '../hooks/useUnknownAreas';
import { useRiskQueue } from '../risks/risksContext';
import { useRisksView } from '../risks/useRisksView';
import type { ChosenVariant } from '../variants/useChosenVariant';
import { useModulesView } from '../variants/useModulesView';
import { withItemKeys } from '../variants/useProjectLists';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { summarize } from './projectSummary';

/**
 * The parts of the Summary of a variant or of all work, calculated from the lists as they are on screen in their sections, with the changes on their way (015 FR-004).
 * Each part has a state of its own, so one that fails leaves the others alone (R-06).
 */
export function useProjectSummary(projectId: string, { variant, queries: variantQueries }: ChosenVariant) {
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
  const { query: modules, view: modulesView } = useModulesView(projectId);
  useUnknownAreas(projectId, workItems.data, areas.data?.items);

  const areaData = areas.data;
  const documentItems = documents.data?.items;
  const summary = useMemo(() => {
    return summarize({
      variant,
      project,
      areas: areaData,
      workItems: workItemsView && { ...workItemsView, idOf: (key) => workItemQueue.idOf(key) },
      risks: risksView && { items: withItemKeys(presentRows(risksView), workItemQueue), idOf: (key) => riskQueue.idOf(key) },
      boundaries: boundariesView && { items: presentRows(boundariesView), idOf: (key) => boundaryQueue.idOf(key) },
      documents: documentItems,
      modules: modulesView && presentRows(modulesView),
    });
  }, [variant, project, areaData, documentItems, workItemsView, risksView, boundariesView, modulesView, workItemQueue, riskQueue, boundaryQueue]);

  // Which risks a variant has follows from the work items too
  const riskQueries = variant === null ? [risks] : [workItems, risks];
  const unknown = [...variantQueries, areas, workItems, risks, boundaries, documents, modules].filter((query) => query.data === undefined);

  return {
    project,
    /** What is known, for the to-dos and for texts that do without a part */
    summary,
    /** `undefined` while they are not known */
    areas: areaData,
    /** Whether everything is there that the to-dos check */
    checks: loadableOf(unknown.length === 0 ? {} : undefined, unknown),
    isProjectGone: isWorkItemQueueGone || isRiskQueueGone || isBoundaryQueueGone,
    estimate: loadableOf(summary.estimate, [...variantQueries, workItems]),
    riskRange: loadableOf(summary.riskRange, [...variantQueries, workItems, risks]),
    table: loadableOf(summary.table, [...variantQueries, areas, workItems]),
    workItemsThatStandOut: loadableOf(summary.workItemsThatStandOut, [...variantQueries, areas, workItems]),
    risksThatStandOut: loadableOf(summary.risksThatStandOut, [...variantQueries, workItems, risks]),
    risks: loadableOf(summary.risks, [...variantQueries, ...riskQueries]),
    reserve: loadableOf(summary.reserve, [...variantQueries, workItems, risks]),
    boundaries: loadableOf(summary.boundaries && { items: summary.boundaries }, [...variantQueries, boundaries]),
  };
}
