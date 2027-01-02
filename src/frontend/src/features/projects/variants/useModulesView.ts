import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectModulesQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { viewTexts } from '../textList/pendingTexts';
import { moduleRules } from './pendingModules';
import { useVariants } from './variantsContext';

/** The modules with the changes on their way. `view` is missing until they are loaded */
export function useModulesView(projectId: string) {
  const { moduleQueue } = useVariants();
  const query = useQuery(projectModulesQuery(projectId));
  const operations = useQueueState(moduleQueue, (state) => state.operations);
  const deletes = useQueueState(moduleQueue, (state) => state.deletes);
  const keysById = useQueueState(moduleQueue, (state) => state.keysById);
  const stored = query.data;
  const view = useMemo(() => stored && viewTexts(moduleRules, stored, { operations, deletes, keysById }), [stored, operations, deletes, keysById]);
  return { query, view };
}
