import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useCurrentUser } from '@/features/auth';
import { getSessionStatus, holdSession, subscribeToSession } from '@/lib/api/sessionHold';
import { isProjectGone, projectAreasQuery, projectKeys, projectWorkItemsQuery } from '../api';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { WorkItemQueue, type WorkItemNotice } from './workItemQueue';
import { useWorkItemQueueState, WorkItemsContext } from './workItemsContext';

/** How long "Undo" is offered in a message (FR-026) */
const undoTimeout = 10_000;
/** How long leaving waits for running changes (research R-09) */
const settleTimeout = 2_000;

export interface WorkItemsProviderProps {
  projectId: string;
  children: ReactNode;
}

/**
 * Owns the changes of a project's work items for the whole visit, so changes on their way and "Undo" survive switching sections.
 * While something could be lost, it keeps the page when the session ends (research R-18) and asks before leaving (R-09).
 * Key it by project.
 */
export function WorkItemsProvider({ projectId, children }: WorkItemsProviderProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const user = useCurrentUser();

  const showNotice = ({ tone, undo, ...message }: WorkItemNotice) =>
    toast[tone]({ ...message, ...(undo && { action: { label: 'Undo', onClick: undo }, timeout: undoTimeout }) });
  const latestNotify = useRef(showNotice);
  latestNotify.current = showNotice;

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
      notify: (notice) => latestNotify.current(notice),
    });
  });
  useEffect(() => queue.connect(), [queue]);

  // Only watches the lists the sections load, and keeps them while another section is open
  const items = useQuery({ ...projectWorkItemsQuery(projectId), enabled: false });
  const areas = useQuery({ ...projectAreasQuery(projectId), enabled: false });
  useEffect(() => {
    if (items.data) {
      queue.reconcile(areas.data && new Set(areas.data.items.map((area) => area.id)));
    }
  }, [queue, items.data, areas.data]);

  const isGone = isProjectGone(items.error) || isProjectGone(areas.error);
  useEffect(() => {
    if (isGone) {
      queue.markProjectGone();
      void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    }
  }, [queue, queryClient, isGone]);

  const isDirty = useWorkItemQueueState(queue, ({ operations, drafts }) => operations.length > 0 || drafts.size > 0);
  const hasUndo = useWorkItemQueueState(queue, ({ deletes }) => deletes.length > 0);
  const needsSession = isDirty || hasUndo;
  useEffect(() => (needsSession ? holdSession(user.id) : undefined), [needsSession, user.id]);

  // Requests of other parts of the page failed while the session had ended
  const sessionStatus = useSyncExternalStore(subscribeToSession, getSessionStatus);
  const previousStatus = useRef(sessionStatus);
  useEffect(() => {
    if (previousStatus.current !== 'active' && sessionStatus === 'active') {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    }
    previousStatus.current = sessionStatus;
  }, [queryClient, sessionStatus]);

  const root = `/projects/${projectId}/`;
  const blocker = useUnsavedChangesGuard(isDirty, async (from, to) => {
    // Between the other sections nothing is lost: the queue stays
    const isLeaving = from === `${root}work-items` || !to.startsWith(root);
    return !isLeaving || queue.settle(settleTimeout);
  });

  return (
    <WorkItemsContext value={queue}>
      {children}
      <UnsavedChangesDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => {
          queue.discardFailed();
          blocker.proceed?.();
        }}
      />
    </WorkItemsContext>
  );
}
