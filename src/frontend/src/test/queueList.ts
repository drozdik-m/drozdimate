import { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { PendingOperation } from '@/features/projects/changes/pendingChange';

/** What tells whether a queue still works */
interface TestedQueue {
  getState: () => { operations: readonly PendingOperation[] };
}

/**
 * The stored list of a queue in a real query cache, connected as the providers do it.
 * A plain variable is not enough: the queue fetches the list again after its changes, and only a cache can stop that fetch
 * before its older list overwrites the next change.
 */
export function queueList<Item, Answer>(path: string, initial: readonly Item[], toItems: (answer: Answer) => readonly Item[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const queryKey = [path];
  queryClient.setQueryData<readonly Item[]>(queryKey, initial);

  return {
    /** For the options of the queue */
    access: {
      read: () => queryClient.getQueryData<readonly Item[]>(queryKey) ?? [],
      write: (items: readonly Item[]) => {
        queryClient.setQueryData<readonly Item[]>(queryKey, items);
      },
      refetch: () =>
        queryClient.fetchQuery<readonly Item[]>({
          queryKey,
          queryFn: async () => {
            const response = await fetch(`${window.location.origin}/api/projects/${path}`);
            if (!response.ok) {
              throw new ApiError(response.status);
            }
            return toItems((await response.json()) as Answer);
          },
          staleTime: 0,
        }),
      cancelRefetch: () => queryClient.cancelQueries({ queryKey }),
    },
    /** Everything is stored or failed, and the list that the queue fetches after its changes has arrived */
    idle: (queue: TestedQueue) =>
      waitFor(() => {
        expect(queue.getState().operations.filter((operation) => operation.state !== 'failed')).toEqual([]);
        expect((queue as unknown as { isRunning: boolean }).isRunning).toBe(false);
        expect(queryClient.isFetching()).toBe(0);
      }),
  };
}
