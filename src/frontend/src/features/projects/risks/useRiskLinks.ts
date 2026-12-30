import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { projectAreasQuery, projectKeys, type Risk } from '../api';
import { loadableOf } from '../api/loadable';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { useBoundariesView } from '../boundaries/useBoundariesView';
import type { RiskLinkTarget } from '../components/RiskRow';
import { statusOf } from '../textList/pendingTexts';
import { statusOf as workItemStatusOf } from '../workItems/pendingWorkItems';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { boundaryOptions, workItemOptions } from './riskLinks';

type Linked = 'workItem' | 'boundary';

/** The entries that risks can be linked to, and those they are linked to, with the changes on their way (R-14). Nothing waits for them */
export function useRiskLinks(projectId: string, risks: readonly Risk[]) {
  const queryClient = useQueryClient();
  const workItemQueue = useWorkItemQueue();
  const boundaryQueue = useBoundaryQueue();

  const areas = useQuery(projectAreasQuery(projectId));
  const { query: workItems, view: workItemsView } = useWorkItemsView(projectId);
  const { query: boundaries, view: boundariesView } = useBoundariesView(projectId);

  const areaItems = areas.data?.items;
  const workItemChoices = useMemo(() => {
    if (!workItemsView || !areaItems) {
      return undefined;
    }
    const { items, statuses } = workItemsView;
    return workItemOptions(items, areaItems, (key) => (workItemStatusOf(statuses, key).isGone ? undefined : workItemQueue.idOf(key)));
  }, [workItemsView, areaItems, workItemQueue]);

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
  const storedBoundaries = boundaries.data;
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
    workItems: loadableOf(workItemChoices && { options: workItemChoices }, [areas, workItems]),
    boundaries: loadableOf(boundaryChoices && { options: boundaryChoices }, [boundaries]),
    targetOf,
  };
}
