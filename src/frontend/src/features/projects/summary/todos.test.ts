import { describe, expect, it } from 'vitest';
import variantsSpecification from '../../../../../../specs/018-modules-variants/spec.md?raw';
import contract from '../../../../../../specs/016-readable-summary/contracts/frontend.md?raw';
import specification from '../../../../../../specs/016-readable-summary/spec.md?raw';
import { plainSpaces } from '@/test/plainSpaces';
import type { Boundary } from '../api';
import { summarize, type SummarySources } from './projectSummary';
import { areasWith, exactly, idOf, riskOf, sourcesOf, testProjectSources, workItem, type SampleLists } from './summarySamples';
import { textsOfTodo, todoGroups, todosOf, type SummaryTodo } from './todos';

const boundaryOf = (type: Boundary['type'], sourceDocumentId: string | null = null): Boundary => ({
  id: `${type}-${sourceDocumentId}`,
  type,
  text: type,
  description: '',
  sourceDocumentId,
  version: 'v1',
  moduleId: null,
  moduleVersion: 'm1',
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
  const { number, finding, advice } = textsOfTodo(todo);
  return plainSpaces(`${number} ${finding} ${advice}`);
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
      { kind: 'describeModules', count: 1 },
    ]);
  });

  it('look at the whole project for what is missing, and at the variant for the rest (018 FR-034)', () => {
    const inside = exactly(100, { areaId: 'area-1' });
    const outside = workItem('Outside', null, { areaId: 'area-2', moduleId: 'M1' });
    const sources = {
      ...sourcesOf({ areas: areasWith(50, 40, 10), workItems: [inside, outside], risks: [riskOf('Outside', null, { moduleId: 'M1' })] }),
      boundaries: { items: [{ ...boundaryOf('exclusion'), moduleId: 'M1' }, { ...boundaryOf('assumption'), moduleId: 'M1' }], idOf },
      modules: [{ description: '' }, { description: 'Known' }],
    };

    expect(todosFrom({ ...sources, variant: { moduleIds: [] } })).toEqual([
      { kind: 'fillAreas', count: 1 },
      { kind: 'checkAreasFarOff', count: 1 },
      { kind: 'describeModules', count: 1 },
    ]);
    expect(todosFrom(sources).map(({ kind }) => kind)).toEqual(['estimateWorkItems', 'fillAreas', 'rateRisks', 'checkAreasFarOff', 'confirmAssumptions', 'describeModules']);
  });

  it('ask for areas in a project without any', () => {
    const todos = todosWith({ areas: areasWith(), workItems: [] });

    expect(todos).toEqual([{ kind: 'completeShares', count: 0, outOf: 0 }]);
    expect(sentence(todos[0])).toBe('0 areas are set up. Set them up first.');
  });

  it('leave out checks whose data is missing', () => {
    const kindsWithout = (list: keyof SummarySources) => todosFrom({ ...testProjectSources, [list]: undefined }).map(({ kind }) => kind);

    expect(kindsWithout('workItems')).toEqual(['rateRisks', 'confirmAssumptions', 'checkOutdatedSources', 'describeModules']);
    expect(kindsWithout('risks')).toEqual(['estimateWorkItems', 'checkAreasFarOff', 'checkWorkItems', 'confirmAssumptions', 'checkOutdatedSources', 'describeModules']);
    expect(kindsWithout('boundaries')).toEqual(['estimateWorkItems', 'rateRisks', 'checkAreasFarOff', 'checkWorkItems', 'describeModules']);
    expect(kindsWithout('modules')).not.toContain('describeModules');
    expect(kindsWithout('documents')).not.toContain('checkOutdatedSources');
    expect(todosFrom({ ...testProjectSources, areas: undefined }).map(({ kind }) => kind)).not.toContain('completeShares');
  });
});

describe('the texts of the to-dos', () => {
  const kinds = todoGroups.flatMap((group) => group.kinds);

  /** Rows such as "| 4, without areas | **0** areas are set up. Set them up first. | Open Areas |", by what stands in their first column */
  const rowsOf = (document: string) =>
    [...document.matchAll(/^\s*\| (\d+(?:, [^|]+)?) \| (\*\*[\d%, ]+\*\* [^|]+) \| ([^|]+) \|\r?$/gm)].map(([, name, text, link]) => [name, text, link]);

  /** Written as in the documents, with the number apart from the sentence */
  const rowOf = (name: string, todo: SummaryTodo) => {
    const { number, finding, advice, link } = textsOfTodo(todo);
    return [name, plainSpaces(`**${number}** ${finding} ${advice}`), link];
  };

  it('are those of the specification', () => {
    const todos: [string, Omit<SummaryTodo, 'kind'>][] = [
      ['1', { count: 14, outOf: 100 }],
      ['2', { count: 2 }],
      ['3', { count: 2, outOf: 12 }],
      ['4', { count: 95, outOf: 12 }],
      ['4, without areas', { count: 0, outOf: 0 }],
      ['5', { count: 1 }],
      ['6', { count: 9 }],
      ['7', { count: 3 }],
      ['8', { count: 0 }],
      ['9', { count: 5 }],
      ['10', { count: 3 }],
      ['11', { count: 0 }],
      ['12', { count: 2 }],
    ];

    expect(kinds).toHaveLength(12);
    expect(todos.map(([name, todo]) => rowOf(name, { kind: kinds[Number.parseInt(name) - 1], ...todo }))).toEqual([...rowsOf(specification), ...rowsOf(variantsSpecification)]);
  });

  it('have the other forms of the contract beside a 1, or beside more', () => {
    const rows = rowsOf(contract);

    expect(rows.map(([name]) => Number.parseInt(name))).toEqual([1, 2, 3, 5, 6, 7, 9, 10]);
    for (const [name, text] of rows) {
      const [count, outOf] = [...text.matchAll(/\d+/g)].map(([digits]) => Number(digits));
      const todo = { kind: kinds[Number.parseInt(name) - 1], count, outOf };
      expect(rowOf(name, todo)).toEqual(rows.find((row) => row[0] === name));
    }
  });

  it('say "of 1" where there is only one in all', () => {
    expect(sentence({ kind: 'estimateWorkItems', count: 1, outOf: 1 })).toBe('1 of 1 work item has no estimate. The price is too low without it.');
    expect(sentence({ kind: 'rateRisks', count: 1, outOf: 1 })).toBe('1 of 1 risk is not rated. The risk range is too low without it.');
  });

  it('have a singular for one module (018 FR-034)', () => {
    expect(sentence({ kind: 'describeModules', count: 1 })).toBe('1 module has no description. The client reads it when a variant leaves it out.');
  });

  it('separate thousands', () => {
    expect(sentence({ kind: 'estimateWorkItems', count: 1000, outOf: 12_000 })).toMatch(/^1,000 of 12,000 work items/);
  });
});
