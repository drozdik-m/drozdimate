import { createContext, use } from 'react';
import type { BoundaryQueue } from './boundaryQueue';

export const BoundariesContext = createContext<BoundaryQueue | null>(null);

/** The changes of the open project's boundaries; only inside `BoundariesProvider` */
export function useBoundaryQueue(): BoundaryQueue {
  const queue = use(BoundariesContext);
  if (!queue) {
    throw new Error('Boundaries need a BoundariesProvider above them.');
  }
  return queue;
}
