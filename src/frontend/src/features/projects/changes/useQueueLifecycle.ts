import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { projectKeys } from '../api';
import { useHoldSession } from '../hooks/useHoldSession';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import type { ChangeQueue, QueueNotice, QueueTypes } from './changeQueue';
import { useQueueState } from './useQueueState';

/** How long "Undo" is offered in a message (005 FR-026) */
const undoTimeout = 10_000;
/** How long leaving waits for running changes (005 research R-09) */
const settleTimeout = 2_000;

/** Shows the messages of a queue. The function stays the same for the whole visit */
export function useQueueNotices(): (notice: QueueNotice) => void {
  const toast = useToast();
  const toastIds = useRef(new Map<string, string>());

  const show = ({ tone, undo, retry, key, ...message }: QueueNotice) => {
    const earlier = key && toastIds.current.get(key);
    if (earlier) {
      toast.close(earlier);
    }
    const id = toast[tone]({ ...message, ...(undo && { action: { label: 'Undo', onClick: undo }, timeout: undoTimeout }), ...(retry && { action: { label: 'Try again', onClick: retry } }) });
    if (key) {
      toastIds.current.set(key, id);
    }
  };
  const latest = useRef(show);
  latest.current = show;
  const [notify] = useState(() => (notice: QueueNotice) => latest.current(notice));
  return notify;
}

export interface QueueLifecycleOptions {
  projectId: string;
  /** The last part of the address of the section whose list the queue changes, such as "work-items" */
  section: string;
  /** A list of the section answered that the project is gone */
  isProjectGone: boolean;
}

/**
 * Connects the queue of a section with the visit. While something could be lost, it keeps the page when the session ends (005 research R-18)
 * and asks before leaving (R-09). Returns the properties of the dialog that asks.
 */
export function useQueueLifecycle<T extends QueueTypes>(queue: ChangeQueue<T>, { projectId, section, isProjectGone }: QueueLifecycleOptions) {
  const queryClient = useQueryClient();
  useEffect(() => queue.connect(), [queue]);

  useEffect(() => {
    if (isProjectGone) {
      queue.markProjectGone();
      void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    }
  }, [queue, queryClient, isProjectGone]);

  const isDirty = useQueueState(queue, ({ operations, drafts }) => operations.length > 0 || drafts.size > 0);
  const hasUndo = useQueueState(queue, ({ deletes }) => deletes.length > 0);
  useHoldSession(isDirty || hasUndo);

  const root = `/projects/${projectId}/`;
  const blocker = useUnsavedChangesGuard(isDirty, async (from, to) => {
    // Between the other sections nothing is lost: the queue stays
    const isLeaving = from === `${root}${section}` || !to.startsWith(root);
    return !isLeaving || queue.settle(settleTimeout);
  });

  return {
    open: blocker.status === 'blocked',
    onStay: () => blocker.reset?.(),
    onLeave: () => {
      queue.discardFailed();
      blocker.proceed?.();
    },
  };
}
