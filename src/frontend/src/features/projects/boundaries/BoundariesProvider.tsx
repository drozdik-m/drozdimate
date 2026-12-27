import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { isProjectGone, projectBoundariesQuery, projectKeys } from '../api';
import { useQueueLifecycle, useQueueNotices } from '../changes/useQueueLifecycle';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { BoundariesContext } from './boundariesContext';
import { BoundaryQueue } from './boundaryQueue';

export interface BoundariesProviderProps {
  projectId: string;
  children: ReactNode;
}

/**
 * Owns the changes of a project's boundaries for the whole visit, so changes on their way and "Undo" survive switching sections.
 * Key it by project.
 */
export function BoundariesProvider({ projectId, children }: BoundariesProviderProps) {
  const queryClient = useQueryClient();
  const notify = useQueueNotices();

  const [queue] = useState(() => {
    const query = projectBoundariesQuery(projectId);
    return new BoundaryQueue({
      projectId,
      read: () => queryClient.getQueryData(query.queryKey) ?? [],
      write: (boundaries) => queryClient.setQueryData(query.queryKey, boundaries),
      refetch: () => queryClient.fetchQuery({ ...query, staleTime: 0 }),
      cancelRefetch: () => queryClient.cancelQueries({ queryKey: query.queryKey }),
      refetchDocuments: () => void queryClient.invalidateQueries({ queryKey: projectKeys.documentList(projectId) }),
      notify,
    });
  });

  // Only watches the list the section loads, and keeps it while another section is open
  const boundaries = useQuery({ ...projectBoundariesQuery(projectId), enabled: false });
  useEffect(() => {
    if (boundaries.data) {
      queue.reconcile();
    }
  }, [queue, boundaries.data]);

  const leaving = useQueueLifecycle(queue, { projectId, section: 'boundaries', isProjectGone: isProjectGone(boundaries.error) });

  return (
    <BoundariesContext value={queue}>
      {children}
      <UnsavedChangesDialog {...leaving} />
    </BoundariesContext>
  );
}
