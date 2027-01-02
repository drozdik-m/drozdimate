import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectVariantsQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { viewVariants } from './pendingVariants';
import { useVariants } from './variantsContext';

/** The variants with the changes on their way. `view` is missing until they are loaded */
export function useVariantsView(projectId: string) {
  const { variantQueue } = useVariants();
  const query = useQuery(projectVariantsQuery(projectId));
  const operations = useQueueState(variantQueue, (state) => state.operations);
  const keysById = useQueueState(variantQueue, (state) => state.keysById);
  const stored = query.data;
  const view = useMemo(() => stored && viewVariants(stored, { operations, keysById }), [stored, operations, keysById]);
  return { query, view };
}
