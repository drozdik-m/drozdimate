import { createContext, use } from 'react';
import type { RiskQueue } from './riskQueue';

export const RisksContext = createContext<RiskQueue | null>(null);

/** The changes of the open project's risks; only inside `RisksProvider` */
export function useRiskQueue(): RiskQueue {
  const queue = use(RisksContext);
  if (!queue) {
    throw new Error('Risks need a RisksProvider above them.');
  }
  return queue;
}
