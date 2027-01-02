import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { isProjectGone, projectBoundariesQuery, projectRisksQuery, projectWorkItemsQuery } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import type { LinkingList } from '../changes/changeQueue';
import { useQueueLifecycle, useQueueNotices } from '../changes/useQueueLifecycle';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { modulesOfWorkItems } from '../variants/entryModules';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { RiskQueue } from './riskQueue';
import { RisksContext } from './risksContext';

export interface RisksProviderProps {
  projectId: string;
  children: ReactNode;
}

/**
 * Owns the changes of a project's risks for the whole visit, so changes on their way and "Undo" survive switching sections.
 * It also connects them to the work items and boundaries they are linked to, so it stands inside of both providers. Key it by project.
 */
export function RisksProvider({ projectId, children }: RisksProviderProps) {
  const queryClient = useQueryClient();
  const notify = useQueueNotices();
  const workItemQueue = useWorkItemQueue();
  const boundaryQueue = useBoundaryQueue();

  const [queue] = useState(() => {
    const query = projectRisksQuery(projectId);
    const refetchOf = (queryKey: QueryKey) => () => void queryClient.invalidateQueries({ queryKey });
    return new RiskQueue({
      projectId,
      read: () => queryClient.getQueryData(query.queryKey) ?? [],
      write: (risks) => queryClient.setQueryData(query.queryKey, risks),
      refetch: () => queryClient.fetchQuery({ ...query, staleTime: 0 }),
      cancelRefetch: () => queryClient.cancelQueries({ queryKey: query.queryKey }),
      workItems: {
        currentIdOf: (id) => workItemQueue.currentIdOf(id),
        refetch: refetchOf(projectWorkItemsQuery(projectId).queryKey),
        moduleSourceOf: async (id) => {
          const items = await workItemQueue.refresh().catch(() => []);
          const followed = modulesOfWorkItems(items).get(id);
          return followed && items.find((item) => item.id === (followed.from ?? id))?.name;
        },
      },
      boundaries: { currentIdOf: (id) => boundaryQueue.currentIdOf(id), refetch: refetchOf(projectBoundariesQuery(projectId).queryKey) },
      notify,
    });
  });

  // A delete of a linked entry removes the link, and its undo brings it back (R-11)
  useEffect(() => {
    const risks: LinkingList = {
      currentIdOf: (id) => queue.currentIdOf(id),
      reload: () => void queryClient.invalidateQueries({ queryKey: projectRisksQuery(projectId).queryKey }),
    };
    workItemQueue.linkedFrom = risks;
    boundaryQueue.linkedFrom = risks;
  }, [queue, workItemQueue, boundaryQueue, queryClient, projectId]);

  // Only watches the list the section loads, and keeps it while another section is open
  const risks = useQuery({ ...projectRisksQuery(projectId), enabled: false });
  useEffect(() => {
    if (risks.data) {
      queue.reconcile();
    }
  }, [queue, risks.data]);

  const leaving = useQueueLifecycle(queue, { projectId, section: 'risks', isProjectGone: isProjectGone(risks.error) });

  return (
    <RisksContext value={queue}>
      {children}
      <UnsavedChangesDialog {...leaving} />
    </RisksContext>
  );
}
