import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectRisksQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { viewTexts } from '../textList/pendingTexts';
import { useRiskQueue } from './risksContext';
import { riskRules } from './pendingRisks';

/** The risks with the changes on their way, for sections that show something about them. `view` is missing until they are loaded */
export function useRisksView(projectId: string) {
  const queue = useRiskQueue();
  const query = useQuery(projectRisksQuery(projectId));
  const operations = useQueueState(queue, (state) => state.operations);
  const deletes = useQueueState(queue, (state) => state.deletes);
  const keysById = useQueueState(queue, (state) => state.keysById);
  const stored = query.data;
  const view = useMemo(() => stored && viewTexts(riskRules, stored, { operations, deletes, keysById }), [stored, operations, deletes, keysById]);
  return { query, view };
}
