import type { ProjectAreas } from '../api';
import type { SectionLinkProps } from '../components/SectionLink';
import { levelOf } from '../risks/riskScales';
import type { ProjectSummary } from './projectSummary';
import { wordFor } from './words';

// What a project misses before its numbers go to the client (FR-012). The kinds and their counts equal those of SummaryCalculator on the server

export type SummaryTodoKind =
  | 'estimateWorkItems'
  | 'fillAreas'
  | 'rateRisks'
  | 'completeShares'
  | 'checkAreasFarOff'
  | 'checkWorkItems'
  | 'respondToRisks'
  | 'addRisks'
  | 'confirmAssumptions'
  | 'checkOutdatedSources'
  | 'addExclusions';

export interface SummaryTodo {
  kind: SummaryTodoKind;
  /** The number the sentence names: the total of the targets for `completeShares`, 0 for something the project does not have at all */
  count: number;
  /** How many there are in all, where the sentence says so */
  outOf?: number;
}

/** A part of the Summary itself, named by its address */
export type SummaryPart = 'estimation' | 'blow-up';

interface TodoTexts {
  /** What is missing or looks odd. It is the link */
  finding: (todo: SummaryTodo) => string;
  advice: (todo: SummaryTodo) => string;
  leadsTo: SectionLinkProps['to'] | { part: SummaryPart };
}

const has = (count: number) => wordFor(count, 'has', 'have');
const is = (count: number) => wordFor(count, 'is', 'are');

const texts: Readonly<Record<SummaryTodoKind, TodoTexts>> = {
  estimateWorkItems: {
    finding: ({ count, outOf = count }) => `${count} of ${outOf} work ${wordFor(outOf, 'item', 'items')} ${has(count)} no estimate.`,
    advice: ({ count }) => `Estimate ${wordFor(count, 'it', 'them')}, or the price is too low.`,
    leadsTo: 'workItems',
  },
  fillAreas: {
    finding: ({ count }) => `${count} ${wordFor(count, 'area', 'areas')} ${has(count)} a target but no work items.`,
    advice: ({ count }) => `Add ${wordFor(count, 'its', 'their')} work, or set the target to 0 %.`,
    leadsTo: 'workItems',
  },
  rateRisks: {
    finding: ({ count, outOf = count }) => `${count} of ${outOf} ${wordFor(outOf, 'risk', 'risks')} ${is(count)} not rated.`,
    advice: ({ count }) => `Rate ${wordFor(count, 'it', 'them')}, or the risk range is too low.`,
    leadsTo: 'risks',
  },
  completeShares: {
    finding: ({ count, outOf }) => (outOf === 0 ? 'There are no areas yet.' : `The targets of the areas total ${count} %.`),
    advice: ({ outOf }) => (outOf === 0 ? 'Set them up first.' : 'Change them to total 100 %.'),
    leadsTo: 'areas',
  },
  checkAreasFarOff: {
    finding: ({ count }) => `${count} ${wordFor(count, 'area is far off its target', 'areas are far off their targets')}.`,
    advice: ({ count }) => `Check ${wordFor(count, 'its estimates or the target', 'their estimates or the targets')}.`,
    leadsTo: { part: 'estimation' },
  },
  checkWorkItems: {
    finding: ({ count }) => `${count} work ${wordFor(count, 'item', 'items')} could blow up.`,
    advice: ({ count }) => `Split ${wordFor(count, 'it', 'them')}, or ask the client about ${wordFor(count, 'it', 'them')}.`,
    leadsTo: { part: 'blow-up' },
  },
  respondToRisks: {
    finding: ({ count }) => `${count} Medium or High ${wordFor(count, 'risk', 'risks')} ${has(count)} no response.`,
    advice: ({ count }) => `Decide what to do about ${wordFor(count, 'it', 'them')}.`,
    leadsTo: 'risks',
  },
  addRisks: { finding: () => 'There are no risks.', advice: () => 'Ask yourself what could go wrong.', leadsTo: 'risks' },
  confirmAssumptions: {
    finding: ({ count }) => `${count} ${wordFor(count, 'assumption', 'assumptions')} ${is(count)} not confirmed.`,
    advice: ({ count }) => (count === 1 ? 'Ask the client, then move it to Constraints if it is confirmed.' : 'Ask the client, then move the confirmed ones to Constraints.'),
    leadsTo: 'boundaries',
  },
  checkOutdatedSources: {
    finding: ({ count }) => `${count} ${wordFor(count, 'boundary comes', 'boundaries come')} from an outdated document.`,
    advice: ({ count }) => `Check whether ${wordFor(count, 'it still holds', 'they still hold')}.`,
    leadsTo: 'boundaries',
  },
  addExclusions: { finding: () => 'There are no exclusions.', advice: () => 'Write down what the price does not include.', leadsTo: 'boundaries' },
};

export const textsOfTodo = (todo: SummaryTodo) => {
  const { finding, advice, leadsTo } = texts[todo.kind];
  return { finding: finding(todo), advice: advice(todo), leadsTo };
};

/** The first group makes the numbers wrong, the second one only needs a look */
export const todoGroups: readonly { title: string; kinds: readonly SummaryTodoKind[] }[] = [
  { title: 'Numbers are incomplete', kinds: ['estimateWorkItems', 'fillAreas', 'rateRisks'] },
  {
    title: 'Worth a check',
    kinds: ['completeShares', 'checkAreasFarOff', 'checkWorkItems', 'respondToRisks', 'addRisks', 'confirmAssumptions', 'checkOutdatedSources', 'addExclusions'],
  },
];

/** The to-dos that apply, in their order. A check whose data is missing is left out */
export function todosOf({ estimate, table, workItemsThatStandOut, risks, boundaries }: ProjectSummary, areas: ProjectAreas | undefined): SummaryTodo[] {
  const some = (kind: SummaryTodoKind, count: number | undefined, outOf?: number): SummaryTodo[] =>
    count ? [{ kind, count, ...(outOf !== undefined && { outOf }) }] : [];
  const riskCount = risks && risks.rated.length + risks.notRatedCount;

  return [
    ...some('estimateWorkItems', estimate?.missingCount, estimate?.leafCount),
    ...some('fillAreas', table?.areas.filter(({ target, leafCount }) => target > 0 && leafCount === 0).length),
    ...some('rateRisks', risks?.notRatedCount, riskCount),
    // The number of areas tells "there are none" from "their targets total 0 %"
    ...(areas && !areas.sharesComplete ? [{ kind: 'completeShares' as const, count: areas.shareTotal, outOf: areas.items.length }] : []),
    ...some('checkAreasFarOff', table?.areas.filter(({ status }) => status === 'farOff').length),
    ...some('checkWorkItems', workItemsThatStandOut?.entries.length),
    ...some('respondToRisks', risks?.rated.filter(({ rating, response }) => levelOf(rating) !== 'low' && response === null).length),
    ...(riskCount === 0 ? [{ kind: 'addRisks' as const, count: 0 }] : []),
    ...some('confirmAssumptions', boundaries?.filter(({ type }) => type === 'assumption').length),
    ...some('checkOutdatedSources', boundaries?.filter(({ hasOutdatedSource }) => hasOutdatedSource).length),
    ...(boundaries?.every(({ type }) => type !== 'exclusion') ? [{ kind: 'addExclusions' as const, count: 0 }] : []),
  ];
}
