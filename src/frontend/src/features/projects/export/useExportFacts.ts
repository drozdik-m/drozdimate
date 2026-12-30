import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectDocumentsQuery } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import { useQueueState } from '../changes/useQueueState';
import { useRiskQueue } from '../risks/risksContext';
import { useProjectSummary } from '../summary/useProjectSummary';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { emptyParts, factsOfScreen } from './emptyParts';

/** Rows of entries that are gone stay in their section for copying their text, but are not exported */
const present = <T extends { id: string }>(view: { items: readonly T[]; statuses: ReadonlyMap<string, { isGone: boolean }> } | undefined) =>
  view?.items.filter(({ id }) => !view.statuses.get(id)?.isGone);

/** What the page Export says about the project before anything is exported, from the lists as they are on screen in their sections (017 R-13) */
export function useExportFacts(projectId: string) {
  const { summary, areas, checks, isProjectGone } = useProjectSummary(projectId);
  const { view: workItems } = useWorkItemsView(projectId);
  const { view: boundaries } = useBoundariesView(projectId);
  const { data: documents } = useQuery(projectDocumentsQuery(projectId));
  const isEverythingLoaded = checks.state === 'loaded';

  const empty = useMemo(
    () =>
      emptyParts(
        factsOfScreen({ summary, areas, workItems: present(workItems), boundaries: present(boundaries), documents: documents?.items, isEverythingLoaded }),
      ),
    [summary, areas, workItems, boundaries, documents, isEverythingLoaded],
  );

  const workItemQueue = useWorkItemQueue();
  const riskQueue = useRiskQueue();
  const boundaryQueue = useBoundaryQueue();
  const areChangesStuck = [
    useQueueState(workItemQueue, () => isStuck(workItemQueue)),
    useQueueState(riskQueue, () => isStuck(riskQueue)),
    useQueueState(boundaryQueue, () => isStuck(boundaryQueue)),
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
