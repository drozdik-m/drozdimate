import type { MutationCache, QueryClient } from '@tanstack/react-query';

/** How long an export waits for changes on their way (017 FR-012) */
export const settleTimeout = 10_000;

/** What a queue of changes offers here */
export interface SettlingQueue {
  readonly isIdle: boolean;
  readonly isSettled: boolean;
  whenIdle: (timeout: number) => Promise<boolean>;
}

/**
 * Waits until no change of the project can go on by itself, at most `timeout` milliseconds. Resolves with whether everything is stored.
 * Some changes go through the queues of the sections, the others, such as those of areas and the warranty, are mutations.
 */
export async function settleChanges(queues: readonly SettlingQueue[], queryClient: QueryClient, timeout = settleTimeout): Promise<boolean> {
  const mutations = queryClient.getMutationCache();
  const deadline = Date.now() + timeout;
  let hasFailed = false;
  const unsubscribe = mutations.subscribe((event) => {
    hasFailed ||= event.type === 'updated' && event.action.type === 'error';
  });

  const isIdle = () => !isAnyRunning(mutations) && queues.every((queue) => queue.isIdle);
  try {
    // Once more after each round, because one change can lead to another one
    do {
      const remaining = Math.max(0, deadline - Date.now());
      await Promise.all([...queues.map((queue) => queue.whenIdle(remaining)), whenNoneRuns(mutations, remaining)]);
    } while (!isIdle() && Date.now() < deadline);
    return isIdle() && !hasFailed && queues.every((queue) => queue.isSettled);
  } finally {
    unsubscribe();
  }
}

const isAnyRunning = (mutations: MutationCache) => mutations.getAll().some(({ state }) => state.status === 'pending');

function whenNoneRuns(mutations: MutationCache, timeout: number): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const timer = setTimeout(finish, timeout);
    const unsubscribe = mutations.subscribe(() => {
      if (!isAnyRunning(mutations)) {
        finish();
      }
    });
    if (!isAnyRunning(mutations)) {
      finish();
    }
  });
}
