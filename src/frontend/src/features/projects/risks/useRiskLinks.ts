import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import type { ComboboxOption } from '@/components/ui/Field';
import { projectAreasQuery, projectBoundariesQuery, projectKeys, type Risk } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { boundaryRules } from '../boundaries/pendingBoundaries';
import { useQueueState } from '../changes/useQueueState';
import type { LinkChoices } from '../components/RiskDetailsPanel';
import type { RiskLinkTarget } from '../components/RiskRow';
import { statusOf, viewTexts } from '../textList/pendingTexts';
import { statusOf as workItemStatusOf } from '../workItems/pendingWorkItems';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { boundaryOptions, workItemOptions } from './riskLinks';

type Linked = 'workItem' | 'boundary';

const choicesOf = (options: readonly ComboboxOption[] | undefined, queries: readonly UseQueryResult[]): LinkChoices => {
  if (options) {
    return { state: 'loaded', options };
  }
  const failed = queries.filter((query) => query.isError);
  return failed.length > 0
    ? { state: 'failed', onRetry: () => failed.forEach((query) => void query.refetch()), retrying: failed.some((query) => query.isFetching) }
    : { state: 'loading' };
};

/** The entries that risks can be linked to, and those they are linked to, with the changes on their way (R-14). Nothing waits for them */
export function useRiskLinks(projectId: string, risks: readonly Risk[]) {
  const queryClient = useQueryClient();
  const workItemQueue = useWorkItemQueue();
  const boundaryQueue = useBoundaryQueue();

  const areas = useQuery(projectAreasQuery(projectId));
  const { query: workItems, view: workItemsView } = useWorkItemsView(projectId);
  const boundaries = useQuery(projectBoundariesQuery(projectId));
  const operations = useQueueState(boundaryQueue, (state) => state.operations);
  const deletes = useQueueState(boundaryQueue, (state) => state.deletes);
  const keysById = useQueueState(boundaryQueue, (state) => state.keysById);

  const areaItems = areas.data?.items;
  const workItemChoices = useMemo(() => {
    if (!workItemsView || !areaItems) {
      return undefined;
    }
    const { items, statuses } = workItemsView;
    return workItemOptions(items, areaItems, (key) => (workItemStatusOf(statuses, key).isGone ? undefined : workItemQueue.idOf(key)));
  }, [workItemsView, areaItems, workItemQueue]);

  const storedBoundaries = boundaries.data;
  const boundariesView = useMemo(
    () => storedBoundaries && viewTexts(boundaryRules, storedBoundaries, { operations, deletes, keysById }),
    [storedBoundaries, operations, deletes, keysById],
  );
  const boundaryChoices = useMemo(() => {
    if (!boundariesView) {
      return undefined;
    }
    const { items, statuses } = boundariesView;
    return boundaryOptions(items, (key) => (statusOf(statuses, key).isGone ? undefined : boundaryQueue.idOf(key)));
  }, [boundariesView, boundaryQueue]);

  const names = useMemo(
    () => ({
      workItem: new Map(workItemsView?.items.map(({ id, name }) => [workItemQueue.idOf(id), name])),
      boundary: new Map(boundariesView?.items.map(({ id, text }) => [boundaryQueue.idOf(id), text])),
    }),
    [workItemsView, boundariesView, workItemQueue, boundaryQueue],
  );

  // The same object while entry and name stay the same, so only rows whose link changed render again
  const targets = useRef(new Map<string, RiskLinkTarget>());
  const targetOf = (kind: Linked, linkedId: string | null): RiskLinkTarget | undefined => {
    if (linkedId === null) {
      return undefined;
    }
    const id = (kind === 'workItem' ? workItemQueue : boundaryQueue).currentIdOf(linkedId);
    const name = names[kind].get(id);
    const key = `${kind}:${id}`;
    const known = targets.current.get(key);
    if (known && known.name === name) {
      return known;
    }
    const target = { id, name };
    targets.current.set(key, target);
    return target;
  };

  // Someone else added or deleted an entry: the lists were loaded at different moments. Once per entry, because this may not help
  const asked = useRef(new Set<string>());
  const storedWorkItems = workItems.data;
  useEffect(() => {
    const unknownIn = (stored: readonly { id: string }[] | undefined, ids: readonly (string | null)[]) => {
      const known = new Set(stored?.map(({ id }) => id));
      return stored ? ids.filter((id) => id !== null && !known.has(id) && !asked.current.has(id)) : [];
    };
    const unknown = [
      ...unknownIn(storedWorkItems, risks.map(({ workItemId }) => workItemId && workItemQueue.currentIdOf(workItemId))),
      ...unknownIn(storedBoundaries, risks.map(({ boundaryId }) => boundaryId && boundaryQueue.currentIdOf(boundaryId))),
    ];
    if (unknown.length > 0) {
      unknown.forEach((id) => id !== null && asked.current.add(id));
      [projectKeys.areas, projectKeys.workItems, projectKeys.boundaries, projectKeys.risks].forEach(
        (keyOf) => void queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
      );
    }
  }, [risks, storedWorkItems, storedBoundaries, workItemQueue, boundaryQueue, queryClient, projectId]);

  return {
    workItems: choicesOf(workItemChoices, [areas, workItems]),
    boundaries: choicesOf(boundaryChoices, [boundaries]),
    targetOf,
  };
}
