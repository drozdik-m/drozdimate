import { formatNumber } from '@/lib/numbers';
import { wordFor } from '../summary/words';
import type { ModuleNumbers } from './variantNumbers';

/** How many entries of each kind have a module */
export type ModuleEntries = Pick<ModuleNumbers, 'workItemCount' | 'riskCount' | 'boundaryCount'>;

const counted = (count: number, one: string, many: string) => (count === 0 ? [] : [`${formatNumber(count)} ${wordFor(count, one, many)}`]);

/** The entries of a module, such as "5 work items" and "1 risk". Kinds without any are left out */
export const entryTexts = ({ workItemCount, riskCount, boundaryCount }: ModuleEntries): string[] => [
  ...counted(workItemCount, 'work item', 'work items'),
  ...counted(riskCount, 'risk', 'risks'),
  ...counted(boundaryCount, 'boundary', 'boundaries'),
];

/** Joins texts within a sentence, such as "Sign-in, Profile picture and Payments" */
export const listText = (texts: readonly string[]): string =>
  texts.length < 2 ? texts.join('') : `${texts.slice(0, -1).join(', ')} and ${texts.slice(-1).join('')}`;

/** How many work items are not estimated, as a sentence without its end */
export const notEstimatedText = (count: number) => `${formatNumber(count)} ${wordFor(count, 'work item is', 'work items are')} not estimated`;
