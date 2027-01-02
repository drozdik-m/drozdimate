import { formatNumber, formatPercent } from '@/lib/numbers';
import type { ProjectAreas } from '../api';
import type { SectionLinkProps } from '../components/SectionLink';
import { assumptionsHash } from '../boundaries/boundaryTypes';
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
  | 'addExclusions'
  | 'describeModules';

export interface SummaryTodo {
  kind: SummaryTodoKind;
  /** The number the sentence names: the total of the targets for `completeShares`, 0 for something the project does not have at all */
  count: number;
  /** How many there are in all, where the sentence says so */
  outOf?: number;
}

/** A part of the Summary itself, named by its address */
export type SummaryPart = 'to-do' | 'estimation' | 'widest-estimates';

/** Where a to-do can be done: a section, or a place in it, or a part of the Summary */
export type TodoPlace = { section: SectionLinkProps['to']; hash?: string } | { part: SummaryPart };

interface TodoTexts {
  /** The count by default */
  number?: (todo: SummaryTodo) => string;
  /** What is missing or looks odd. It continues the number */
  finding: (todo: SummaryTodo) => string;
  advice: (todo: SummaryTodo) => string;
  /** Names the action */
  link: (todo: SummaryTodo) => string;
  leadsTo: TodoPlace;
}

const has = (count: number) => wordFor(count, 'has', 'have');
const is = (count: number) => wordFor(count, 'is', 'are');
const it = (count: number) => wordFor(count, 'it', 'them');

const texts: Readonly<Record<SummaryTodoKind, TodoTexts>> = {
  estimateWorkItems: {
    finding: ({ count, outOf = count }) => `of ${formatNumber(outOf)} work ${wordFor(outOf, 'item', 'items')} ${has(count)} no estimate.`,
    advice: ({ count }) => `The price is too low without ${it(count)}.`,
    link: ({ count }) => `Estimate ${it(count)}`,
    leadsTo: { section: 'workItems' },
  },
  fillAreas: {
    finding: ({ count }) => `${wordFor(count, 'area', 'areas')} ${has(count)} a target but no work items.`,
    advice: ({ count }) => `Add ${wordFor(count, 'its work, or set the target', 'their work, or set the targets')} to ${formatPercent(0)}.`,
    link: () => 'Open Work items',
    leadsTo: { section: 'workItems' },
  },
  rateRisks: {
    finding: ({ count, outOf = count }) => `of ${formatNumber(outOf)} ${wordFor(outOf, 'risk', 'risks')} ${is(count)} not rated.`,
    advice: ({ count }) => `The risk range is too low without ${it(count)}.`,
    link: ({ count }) => `Rate ${it(count)}`,
    leadsTo: { section: 'risks' },
  },
  completeShares: {
    number: ({ count, outOf }) => (outOf === 0 ? formatNumber(0) : formatPercent(count)),
    finding: ({ outOf }) => (outOf === 0 ? 'areas are set up.' : 'is the total of the area targets.'),
    advice: ({ outOf }) => (outOf === 0 ? 'Set them up first.' : `Change them to total ${formatPercent(100)}.`),
    link: () => 'Open Areas',
    leadsTo: { section: 'areas' },
  },
  checkAreasFarOff: {
    finding: ({ count }) => `${wordFor(count, 'area is far off its target', 'areas are far off their targets')}.`,
    advice: ({ count }) => `Check ${wordFor(count, 'its estimates or the target', 'their estimates or the targets')}.`,
    link: ({ count }) => `Show the ${wordFor(count, 'area', 'areas')}`,
    leadsTo: { part: 'estimation' },
  },
  checkWorkItems: {
    finding: ({ count }) => `work ${wordFor(count, 'item', 'items')} could blow up.`,
    advice: ({ count }) => `Split ${it(count)}, or ask the client.`,
    link: ({ count }) => `Show the work ${wordFor(count, 'item', 'items')}`,
    leadsTo: { part: 'widest-estimates' },
  },
  respondToRisks: {
    finding: ({ count }) => `Medium or High ${wordFor(count, 'risk', 'risks')} ${has(count)} no response.`,
    advice: ({ count }) => `Decide what to do about ${it(count)}.`,
    link: () => 'Open Risks',
    leadsTo: { section: 'risks' },
  },
  addRisks: {
    finding: () => 'risks are written down.',
    advice: () => 'Ask yourself what could go wrong.',
    link: () => 'Open Risks',
    leadsTo: { section: 'risks' },
  },
  confirmAssumptions: {
    finding: ({ count }) => `${wordFor(count, 'assumption', 'assumptions')} ${is(count)} not confirmed.`,
    advice: ({ count }) => `Ask the client, then make ${wordFor(count, 'it a Constraint', 'them Constraints')}.`,
    link: () => 'Open Assumptions',
    leadsTo: { section: 'boundaries', hash: assumptionsHash },
  },
  checkOutdatedSources: {
    finding: ({ count }) => `${wordFor(count, 'boundary comes', 'boundaries come')} from an outdated document.`,
    advice: ({ count }) => `Check whether ${wordFor(count, 'it still holds', 'they still hold')}.`,
    link: () => 'Open Boundaries',
    leadsTo: { section: 'boundaries' },
  },
  addExclusions: {
    finding: () => 'exclusions are written down.',
    advice: () => 'Write down what the price does not include.',
    link: () => 'Open Boundaries',
    leadsTo: { section: 'boundaries' },
  },
  describeModules: {
    finding: ({ count }) => `${wordFor(count, 'module', 'modules')} ${has(count)} no description.`,
    advice: ({ count }) => `The client reads it when a variant leaves ${it(count)} out.`,
    link: () => 'Open Variants',
    leadsTo: { section: 'variants' },
  },
};

/** The parts of the row of a to-do. The number stands apart, so it can be shown in its own way (016 FR-014) */
export function textsOfTodo(todo: SummaryTodo) {
  const { number, finding, advice, link, leadsTo } = texts[todo.kind];
  return { number: number?.(todo) ?? formatNumber(todo.count), finding: finding(todo), advice: advice(todo), link: link(todo), leadsTo };
}

/** The first group makes the numbers wrong, the second one only needs a look */
export const todoGroups: readonly { title: string; isWarning?: boolean; kinds: readonly SummaryTodoKind[] }[] = [
  { title: 'Numbers are incomplete', isWarning: true, kinds: ['estimateWorkItems', 'fillAreas', 'rateRisks'] },
  {
    title: 'Worth a check',
    kinds: ['completeShares', 'checkAreasFarOff', 'checkWorkItems', 'respondToRisks', 'addRisks', 'confirmAssumptions', 'checkOutdatedSources', 'addExclusions', 'describeModules'],
  },
];

/** The to-dos that apply, in their order: those of the chosen variant, and those of the whole project. A check whose data is missing is left out */
export function todosOf({ estimate, table, workItemsThatStandOut, risks, boundaries, gaps }: ProjectSummary, areas: ProjectAreas | undefined): SummaryTodo[] {
  const some = (kind: SummaryTodoKind, count: number | undefined, outOf?: number): SummaryTodo[] =>
    count ? [{ kind, count, ...(outOf !== undefined && { outOf }) }] : [];
  const riskCount = risks && risks.rated.length + risks.notRatedCount;

  return [
    ...some('estimateWorkItems', estimate?.missingCount, estimate?.leafCount),
    ...some('fillAreas', gaps.unusedAreaCount),
    ...some('rateRisks', risks?.notRatedCount, riskCount),
    // The number of areas tells "there are none" from "their targets total 0 %"
    ...(areas && !areas.sharesComplete ? [{ kind: 'completeShares' as const, count: areas.shareTotal, outOf: areas.items.length }] : []),
    ...some('checkAreasFarOff', table?.areas.filter(({ status }) => status === 'farOff').length),
    ...some('checkWorkItems', workItemsThatStandOut?.entries.length),
    ...some('respondToRisks', risks?.rated.filter(({ rating, response }) => levelOf(rating) !== 'low' && response === null).length),
    ...(gaps.hasNoRisks ? [{ kind: 'addRisks' as const, count: 0 }] : []),
    ...some('confirmAssumptions', boundaries?.filter(({ type }) => type === 'assumption').length),
    ...some('checkOutdatedSources', boundaries?.filter(({ hasOutdatedSource }) => hasOutdatedSource).length),
    ...(gaps.hasNoExclusions ? [{ kind: 'addExclusions' as const, count: 0 }] : []),
    ...some('describeModules', gaps.undescribedModuleCount),
  ];
}
