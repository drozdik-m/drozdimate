import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectDocumentsQuery } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import { presentRows } from '../changes/presentRows';
import { useQueueState } from '../changes/useQueueState';
import { useRiskQueue } from '../risks/risksContext';
import { useProjectSummary } from '../summary/useProjectSummary';
import type { ChosenVariant } from '../variants/useChosenVariant';
import { useLeftOutModules } from '../variants/useLeftOutModules';
import { contentOf } from '../variants/variantContent';
import { useVariants } from '../variants/variantsContext';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { emptyParts, factsOfScreen } from './emptyParts';
import type { ExportPartId } from './exportParts';

/** What the page Export says about the project before anything is exported, from the lists as they are on screen in their sections (017 R-13) */
export function useExportFacts(projectId: string, chosen: ChosenVariant, ticks: ReadonlySet<ExportPartId>) {
  const { variant } = chosen;
  const { summary, areas, checks, isProjectGone } = useProjectSummary(projectId, chosen);
  const { view: workItems } = useWorkItemsView(projectId);
  const { view: boundaries } = useBoundariesView(projectId);
  const leftOutModules = useLeftOutModules(projectId, variant);
  const { data: documents } = useQuery(projectDocumentsQuery(projectId));
  const { moduleQueue, variantQueue } = useVariants();
  const isEverythingLoaded = checks.state === 'loaded';

  const facts = useMemo(
    () =>
      factsOfScreen({
        summary,
        areas,
        ...(variant !== undefined && {
          workItems: workItems && contentOf(variant?.moduleIds, { workItems: presentRows(workItems), risks: [], boundaries: [] }).workItems,
          boundaries: boundaries && contentOf(variant?.moduleIds, { workItems: [], risks: [], boundaries: presentRows(boundaries) }).boundaries,
          leftOutCount: leftOutModules?.length,
        }),
        documents: documents?.items,
        isEverythingLoaded,
      }),
    [summary, areas, workItems, boundaries, variant, leftOutModules, documents, isEverythingLoaded],
  );
  const empty = useMemo(() => emptyParts(facts, ticks), [facts, ticks]);

  const workItemQueue = useWorkItemQueue();
  const riskQueue = useRiskQueue();
  const boundaryQueue = useBoundaryQueue();
  const areChangesStuck = [
    useQueueState(workItemQueue, () => isStuck(workItemQueue)),
    useQueueState(riskQueue, () => isStuck(riskQueue)),
    useQueueState(boundaryQueue, () => isStuck(boundaryQueue)),
    useQueueState(moduleQueue, () => isStuck(moduleQueue)),
    useQueueState(variantQueue, () => isStuck(variantQueue)),
  ].includes(true);

  return {
    emptyParts: empty,
    /** `undefined` while the work items are not loaded */
    estimate: summary.estimate,
    /** A change could not be stored, so the export will not have it */
    areChangesStuck,
    isProjectGone,
  };
}

const isStuck = (queue: { isIdle: boolean; isSettled: boolean }) => queue.isIdle && !queue.isSettled;
