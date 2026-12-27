import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { isProjectGone, projectAreasQuery, projectKeys, projectWorkItemsQuery } from '../api';
import { useQueueLifecycle, useQueueNotices } from '../changes/useQueueLifecycle';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { WorkItemQueue } from './workItemQueue';
import { WorkItemsContext } from './workItemsContext';

export interface WorkItemsProviderProps {
  projectId: string;
  children: ReactNode;
}

/**
 * Owns the changes of a project's work items for the whole visit, so changes on their way and "Undo" survive switching sections.
 * Key it by project.
 */
export function WorkItemsProvider({ projectId, children }: WorkItemsProviderProps) {
  const queryClient = useQueryClient();
  const notify = useQueueNotices();

  const [queue] = useState(() => {
    const itemsQuery = projectWorkItemsQuery(projectId);
    return new WorkItemQueue({
      projectId,
      read: () => queryClient.getQueryData(itemsQuery.queryKey) ?? [],
      write: (items) => queryClient.setQueryData(itemsQuery.queryKey, [...items]),
      refetch: () => {
        // The areas may have changed with the items, as when one was deleted
        void queryClient.invalidateQueries({ queryKey: projectKeys.areas(projectId) });
        return queryClient.fetchQuery({ ...itemsQuery, staleTime: 0 });
      },
      cancelRefetch: () => queryClient.cancelQueries({ queryKey: itemsQuery.queryKey }),
      notify,
    });
  });

  // Only watches the lists the sections load, and keeps them while another section is open
  const items = useQuery({ ...projectWorkItemsQuery(projectId), enabled: false });
  const areas = useQuery({ ...projectAreasQuery(projectId), enabled: false });
  useEffect(() => {
    if (items.data) {
      queue.reconcile(areas.data && new Set(areas.data.items.map((area) => area.id)));
    }
  }, [queue, items.data, areas.data]);

  const leaving = useQueueLifecycle(queue, {
    projectId,
    section: 'work-items',
    isProjectGone: isProjectGone(items.error) || isProjectGone(areas.error),
  });

  return (
    <WorkItemsContext value={queue}>
      {children}
      <UnsavedChangesDialog {...leaving} />
    </WorkItemsContext>
  );
}
