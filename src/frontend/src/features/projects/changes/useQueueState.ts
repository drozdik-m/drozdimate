import { useSyncExternalStore } from 'react';
import type { ChangeQueue, ChangeQueueState, QueueTypes } from './changeQueue';

/** Renders again only when the selected part changes, so typing does not render the whole list. `select` must not build new objects */
export function useQueueState<T extends QueueTypes, Selected>(
  queue: Pick<ChangeQueue<T>, 'subscribe' | 'getState'>,
  select: (state: ChangeQueueState<T>) => Selected,
): Selected {
  return useSyncExternalStore(queue.subscribe, () => select(queue.getState()));
}
