import { describe, expect, it } from 'vitest';
import contract from '../../../../../../specs/015-project-summary/contracts/frontend.md?raw';
import type { Boundary } from '../api';
import { summarize, type SummarySources } from './projectSummary';
import { areasWith, exactly, idOf, riskOf, sourcesOf, testProjectSources, workItem, type SampleLists } from './summarySamples';
import { textsOfTodo, todoGroups, todosOf, type SummaryTodo, type SummaryTodoKind } from './todos';

const boundaryOf = (type: Boundary['type'], sourceDocumentId: string | null = null): Boundary => ({
  id: `${type}-${sourceDocumentId}`,
  type,
  text: type,
  description: '',
  sourceDocumentId,
  version: 'v1',
});

const documentOf = (id: string, state: 'current' | 'outdated') => ({
  id,
  name: id,
  shortDescription: '',
  origin: '',
  state,
  position: 1,
  lastChangedAt: '',
  lastChangedBy: '',
  version: 'v1',
});

const todosFrom = (sources: SummarySources) => todosOf(summarize(sources), sources.areas);

/** A project in which nothing is left to do, with some lists replaced */
const todosWith = ({ boundaries = [boundaryOf('exclusion')], ...lists }: SampleLists & { boundaries?: Boundary[] }) =>
  todosFrom({
    ...sourcesOf({ workItems: [exactly(100)], risks: [riskOf('R1', ['rare', 'minor'])], ...lists }),
    boundaries: { items: boundaries, idOf },
    documents: [documentOf('old', 'outdated'), documentOf('new', 'current')],
  });

const sentence = (todo: SummaryTodo) => {
  const { finding, advice } = textsOfTodo(todo);
  return `${finding} ${advice}`;
};

describe('the to-dos', () => {
  it('are none when nothing is missing', () => {
    expect(todosWith({})).toEqual([]);
  });

  it.each<[string, Parameters<typeof todosWith>[0], SummaryTodo]>([
    ['work items without an estimate', { workItems: [exactly(100), workItem('A', null)] }, { kind: 'estimateWorkItems', count: 1, outOf: 2 }],
    ['risks that are not rated', { risks: [riskOf('R1', ['rare', 'minor']), riskOf('R2', null)] }, { kind: 'rateRisks', count: 1, outOf: 2 }],
    ['targets that do not total 100 %', { areas: areasWith(90) }, { kind: 'completeShares', count: 90, outOf: 1 }],
    ['no risks', { risks: [] }, { kind: 'addRisks', count: 0 }],
    ['assumptions', { boundaries: [boundaryOf('exclusion'), boundaryOf('assumption')] }, { kind: 'confirmAssumptions', count: 1 }],
    ['an outdated source', { boundaries: [boundaryOf('exclusion', 'old'), boundaryOf('constraint', 'new')] }, { kind: 'checkOutdatedSources', count: 1 }],
    ['no exclusions', { boundaries: [boundaryOf('constraint')] }, { kind: 'addExclusions', count: 0 }],
    ['a wide estimate', { workItems: [workItem('A', [0, 10, 90])] }, { kind: 'checkWorkItems', count: 1 }],
  ])('name %s', (_, lists, todo) => {
    expect(todosWith(lists)).toEqual([todo]);
  });

  it('count areas with a target but without work items, and those far off their target', () => {
    expect(todosWith({ areas: areasWith(80, 20, 0) })).toEqual([
      { kind: 'fillAreas', count: 1 },
      { kind: 'checkAreasFarOff', count: 1 },
    ]);
  });

  it('count Medium and High risks without a response, but not Low ones', () => {
    const risks = [riskOf('High', ['likely', 'severe']), riskOf('Medium', ['likely', 'moderate']), riskOf('Low', ['rare', 'minor'])];

    expect(todosWith({ risks })).toEqual([{ kind: 'respondToRisks', count: 2 }]);
    expect(todosWith({ risks: risks.map((risk) => ({ ...risk, response: 'accept' })) })).toEqual([]);
  });

  it('are those of the specification for the Test Project', () => {
    expect(todosFrom(testProjectSources)).toEqual([
      { kind: 'estimateWorkItems', count: 14, outOf: 100 },
      { kind: 'rateRisks', count: 2, outOf: 11 },
      { kind: 'checkAreasFarOff', count: 1 },
      { kind: 'checkWorkItems', count: 9 },
      { kind: 'confirmAssumptions', count: 5 },
      { kind: 'checkOutdatedSources', count: 1 },
    ]);
  });

  it('ask for areas in a project without any', () => {
    const todos = todosWith({ areas: areasWith(), workItems: [] });

    expect(todos).toEqual([{ kind: 'completeShares', count: 0, outOf: 0 }]);
    expect(sentence(todos[0])).toBe('There are no areas yet. Set them up first.');
  });

  it('leave out checks whose data is missing', () => {
    const kindsWithout = (list: keyof SummarySources) => todosFrom({ ...testProjectSources, [list]: undefined }).map(({ kind }) => kind);

    expect(kindsWithout('workItems')).toEqual(['rateRisks', 'confirmAssumptions', 'checkOutdatedSources']);
    expect(kindsWithout('risks')).toEqual(['estimateWorkItems', 'checkAreasFarOff', 'checkWorkItems', 'confirmAssumptions', 'checkOutdatedSources']);
    expect(kindsWithout('boundaries')).toEqual(['estimateWorkItems', 'rateRisks', 'checkAreasFarOff', 'checkWorkItems']);
    expect(kindsWithout('documents')).not.toContain('checkOutdatedSources');
    expect(todosFrom({ ...testProjectSources, areas: undefined }).map(({ kind }) => kind)).not.toContain('completeShares');
  });
});

describe('the sentences of the to-dos', () => {
  const kinds = todoGroups.flatMap((group) => group.kinds);

  it('are those of the contract, in its order', () => {
    const counts: Record<SummaryTodoKind, Omit<SummaryTodo, 'kind'>> = {
      estimateWorkItems: { count: 14, outOf: 100 },
      fillAreas: { count: 2 },
      rateRisks: { count: 2, outOf: 11 },
      completeShares: { count: 90, outOf: 12 },
      checkAreasFarOff: { count: 1 },
      checkWorkItems: { count: 9 },
      respondToRisks: { count: 3 },
      addRisks: { count: 0 },
      confirmAssumptions: { count: 5 },
      checkOutdatedSources: { count: 1 },
      addExclusions: { count: 0 },
    };
    const rows = [...contract.matchAll(/^\| (\d+) \| (.+?) \|\r?$/gm)].map(([, , text]) => text.replace(/ Without areas: .*/, ''));

    expect(rows).toHaveLength(11);
    expect(kinds.map((kind) => sentence({ kind, ...counts[kind] }))).toEqual(rows);
  });

  it('are in the singular beside a 1 and in the plural beside other numbers', () => {
    expect(kinds.map((kind) => sentence({ kind, count: 1, outOf: 2 }))).toEqual(
      expect.arrayContaining([
        '1 of 2 work items has no estimate. Estimate it, or the price is too low.',
        '1 area has a target but no work items. Add its work, or set the target to 0 %.',
        '1 of 2 risks is not rated. Rate it, or the risk range is too low.',
        '1 work item could blow up. Split it, or ask the client about it.',
        '1 Medium or High risk has no response. Decide what to do about it.',
        '1 assumption is not confirmed. Ask the client, then move it to Constraints if it is confirmed.',
      ]),
    );
    expect(sentence({ kind: 'checkAreasFarOff', count: 2 })).toBe('2 areas are far off their targets. Check their estimates or the targets.');
    expect(sentence({ kind: 'checkOutdatedSources', count: 2 })).toBe('2 boundaries come from an outdated document. Check whether they still hold.');
  });
});
