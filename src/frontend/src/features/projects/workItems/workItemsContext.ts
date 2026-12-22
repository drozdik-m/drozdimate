import { createContext, use, useSyncExternalStore } from 'react';
import type { WorkItemQueue, WorkItemQueueState } from './workItemQueue';

export const WorkItemsContext = createContext<WorkItemQueue | null>(null);

/** The changes of the open project's work items; only inside `WorkItemsProvider` */
export function useWorkItemQueue(): WorkItemQueue {
  const queue = use(WorkItemsContext);
  if (!queue) {
    throw new Error('Work items need a WorkItemsProvider above them.');
  }
  return queue;
}

/** Renders again only when the selected part changes, so typing does not render the whole list. `select` must not build new objects */
export function useWorkItemQueueState<T>(queue: WorkItemQueue, select: (state: WorkItemQueueState) => T): T {
  return useSyncExternalStore(queue.subscribe, () => select(queue.getState()));
}
