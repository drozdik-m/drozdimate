import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectWorkItemsQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { viewWorkItems } from './workItemQueue';
import { useWorkItemQueue } from './workItemsContext';

/** The work items with the changes on their way, for sections that show something about them. `view` is missing until they are loaded */
export function useWorkItemsView(projectId: string) {
  const queue = useWorkItemQueue();
  const query = useQuery(projectWorkItemsQuery(projectId));
  const operations = useQueueState(queue, (state) => state.operations);
  const deletes = useQueueState(queue, (state) => state.deletes);
  const keysById = useQueueState(queue, (state) => state.keysById);
  const stored = query.data;
  const view = useMemo(() => stored && viewWorkItems(stored, { operations, deletes, keysById }), [stored, operations, deletes, keysById]);
  return { query, view };
}
