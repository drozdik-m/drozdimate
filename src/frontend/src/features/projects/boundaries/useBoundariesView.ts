import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectBoundariesQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { viewTexts } from '../textList/pendingTexts';
import { useBoundaryQueue } from './boundariesContext';
import { boundaryRules } from './pendingBoundaries';

/** The boundaries with the changes on their way, for sections that show something about them. `view` is missing until they are loaded */
export function useBoundariesView(projectId: string) {
  const queue = useBoundaryQueue();
  const query = useQuery(projectBoundariesQuery(projectId));
  const operations = useQueueState(queue, (state) => state.operations);
  const deletes = useQueueState(queue, (state) => state.deletes);
  const keysById = useQueueState(queue, (state) => state.keysById);
  const stored = query.data;
  const view = useMemo(() => stored && viewTexts(boundaryRules, stored, { operations, deletes, keysById }), [stored, operations, deletes, keysById]);
  return { query, view };
}
