import { createContext, use } from 'react';
import type { WorkItemQueue } from './workItemQueue';

export const WorkItemsContext = createContext<WorkItemQueue | null>(null);

/** The changes of the open project's work items; only inside `WorkItemsProvider` */
export function useWorkItemQueue(): WorkItemQueue {
  const queue = use(WorkItemsContext);
  if (!queue) {
    throw new Error('Work items need a WorkItemsProvider above them.');
  }
  return queue;
}
