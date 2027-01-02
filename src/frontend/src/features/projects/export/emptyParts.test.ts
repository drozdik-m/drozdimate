import { describe, expect, it } from 'vitest';
import { testProject } from '@/test/testProject';
import type { ProjectExport } from '../api/projectExport';
import { summarize } from '../summary/projectSummary';
import { areasWith, exactly, riskOf, sourcesOf, testProjectSources, workItem, type SampleLists } from '../summary/summarySamples';
import { emptyParts, factsOfExport, factsOfScreen, type PartFacts, type ScreenLists } from './emptyParts';
import { allExportParts, type ExportPartId } from './exportParts';

const everything: PartFacts = {
  isEstimated: true,
  hasRiskRange: true,
  hasTodos: true,
  hasWorkItems: true,
  hasWorkItemDetails: true,
  hasWidestEstimates: true,
  hasRisks: true,
  hasBoundaries: true,
  hasBoundaryDetails: true,
  hasLeftOutModules: true,
  hasCurrentDocuments: true,
};

const nothing = Object.fromEntries(Object.keys(everything).map((fact) => [fact, false])) as unknown as PartFacts;
const notKnown = Object.fromEntries(Object.keys(everything).map((fact) => [fact, undefined])) as unknown as PartFacts;
const allIds = allExportParts.map(({ id }) => id);
const noTicks: ReadonlySet<ExportPartId> = new Set();
/** With the modules that a variant leaves out */
const withModules: ReadonlySet<ExportPartId> = new Set(['boundaries', 'left-out-modules']);

describe('emptyParts', () => {
  it.each<[keyof PartFacts, string[]]>([
    ['isEstimated', ['final-numbers', 'warranty-split', 'if-risks-happen', 'effort-by-area', 'ranges-and-targets']],
    ['hasRiskRange', ['if-risks-happen']],
    ['hasTodos', ['to-do']],
    ['hasWorkItems', ['work-items']],
    ['hasWorkItemDetails', ['work-item-details']],
    ['hasWidestEstimates', ['widest-estimates']],
    ['hasRisks', ['risk-overview', 'risk-list']],
    ['hasBoundaries', ['boundaries']],
    ['hasBoundaryDetails', ['boundary-details']],
    ['hasLeftOutModules', ['left-out-modules']],
    ['hasCurrentDocuments', ['documents']],
  ])('without %s', (fact, expected) => {
    expect([...emptyParts({ ...everything, [fact]: false }, noTicks)]).toEqual(expected);
    expect(emptyParts({ ...everything, [fact]: undefined }, noTicks).size).toBe(0);
  });

  it('has none in a full project, and none while nothing is known', () => {
    expect(emptyParts(everything, noTicks).size).toBe(0);
    expect(emptyParts(notKnown, noTicks).size).toBe(0);
  });

  it('has every part in a project that has only to-dos', () => {
    expect([...emptyParts({ ...nothing, hasTodos: true }, noTicks)]).toEqual(allIds);
    // Something else may still come
    expect(emptyParts({ ...nothing, hasTodos: true, hasCurrentDocuments: undefined }, noTicks).has('to-do')).toBe(false);
  });
});

describe('Boundaries', () => {
  it.each<[hasBoundaries: boolean | undefined, hasLeftOutModules: boolean | undefined, ticks: ReadonlySet<ExportPartId>, isEmpty: boolean]>([
    [false, true, withModules, false],
    [false, false, withModules, true],
    [false, undefined, withModules, false],
    [undefined, false, withModules, false],
    [true, false, withModules, false],
    // The detail has content, but nobody wants it
    [false, true, new Set<ExportPartId>(['boundaries']), true],
  ])('with boundaries: %s and modules that are left out: %s', (hasBoundaries, hasLeftOutModules, ticks, isEmpty) => {
    expect(emptyParts({ ...everything, hasBoundaries, hasLeftOutModules }, ticks).has('boundaries')).toBe(isEmpty);
  });

  it('can be the only content of a project, which then has to-dos as well', () => {
    const empty = emptyParts({ ...nothing, hasTodos: true, hasLeftOutModules: true }, withModules);

    expect(allIds.filter((id) => !empty.has(id))).toEqual(['to-do', 'boundaries', 'left-out-modules']);
  });
});

/** Everything loaded, with one area and no boundaries or documents */
const screenOf = (lists: SampleLists, more: Partial<ScreenLists> = {}): ScreenLists => {
  const sources = sourcesOf(lists);
  return {
    summary: summarize(sources),
    areas: sources.areas,
    workItems: lists.workItems ?? [],
    boundaries: [],
    leftOutCount: 0,
    documents: [],
    isEverythingLoaded: true,
    ...more,
  };
};

const emptyOnScreen = (lists: SampleLists, more?: Partial<ScreenLists>) => [...emptyParts(factsOfScreen(screenOf(lists, more)), noTicks)];

describe('the lists on screen', () => {
  it('have everything in the Test Project', () => {
    const { areas, workItems, boundaries, documents } = testProject;
    const lists = { summary: summarize(testProjectSources), areas, workItems, boundaries, leftOutCount: 1, documents: documents.items, isEverythingLoaded: true };

    expect(emptyParts(factsOfScreen(lists), noTicks).size).toBe(0);
  });

  it('are empty in a new project, although it has to-dos', () => {
    expect(emptyOnScreen({ areas: areasWith() })).toEqual(allIds);
    expect(emptyOnScreen({ areas: areasWith(100) })).toEqual(allIds);
  });

  it('have work items without numbers when nothing is estimated', () => {
    expect(emptyOnScreen({ workItems: [workItem('A', null)] })).toEqual(
      allIds.filter((id) => id !== 'work-items' && id !== 'to-do'),
    );
    expect(emptyOnScreen({ workItems: [workItem('A', null, { description: 'Text' })] })).not.toContain('work-item-details');
  });

  it('have no range without a risk that counts', () => {
    const workItems = [exactly(100)];

    expect(emptyOnScreen({ workItems })).toEqual(expect.arrayContaining(['if-risks-happen', 'risk-overview', 'risk-list']));
    const withUnrated = emptyOnScreen({ workItems, risks: [riskOf('R', null)] });
    expect(withUnrated).toContain('if-risks-happen');
    expect(withUnrated).not.toContain('risk-list');
  });

  it('have details of boundaries only with a description or a source', () => {
    const plain = { description: '', sourceDocumentId: null };

    expect(emptyOnScreen({}, { boundaries: [plain] })).toContain('boundary-details');
    expect(emptyOnScreen({}, { boundaries: [plain, { ...plain, description: 'Text' }] })).not.toContain('boundary-details');
    expect(emptyOnScreen({}, { boundaries: [{ ...plain, sourceDocumentId: 'd1' }] })).not.toContain('boundary-details');
  });

  it('have no documents when all are outdated', () => {
    const documents = testProject.documents.items.filter(({ state }) => state === 'outdated');

    expect(documents).toHaveLength(1);
    expect(emptyOnScreen({}, { documents })).toContain('documents');
    expect(emptyOnScreen({}, { documents: testProject.documents.items })).not.toContain('documents');
  });

  it('say nothing about what is not loaded', () => {
    const summary = summarize({ ...sourcesOf({}), areas: undefined, workItems: undefined, risks: undefined, boundaries: undefined, documents: undefined });
    const notLoaded = { summary, areas: undefined, workItems: undefined, boundaries: undefined, documents: undefined, isEverythingLoaded: false };

    expect(emptyParts(factsOfScreen(notLoaded), noTicks).size).toBe(0);
  });
});

describe('the answer for an export', () => {
  const answer = testProject.export;
  const emptyIn = (values: Partial<ProjectExport>) => [...emptyParts(factsOfExport({ ...answer, leftOutModules: [{ name: 'M', description: '' }], ...values }), noTicks)];

  it('is judged like the lists', () => {
    expect(emptyIn({})).toEqual([]);
    expect(emptyIn({ estimate: null, riskCases: [] })).toEqual(['final-numbers', 'warranty-split', 'if-risks-happen', 'effort-by-area', 'ranges-and-targets']);
    expect(emptyIn({ riskCases: [], widestEstimates: [], risks: [], todos: [], boundaries: [], documents: [] })).toEqual([
      'if-risks-happen',
      'to-do',
      'widest-estimates',
      'risk-overview',
      'risk-list',
      'boundaries',
      'boundary-details',
      'documents',
    ]);
    expect(emptyIn({ documents: answer.documents.filter(({ state }) => state === 'outdated') })).toEqual(['documents']);
  });

  it('is empty when only to-dos are left', () => {
    expect(emptyIn({ estimate: null, riskCases: [], workItems: [], widestEstimates: [], risks: [], boundaries: [], leftOutModules: [], documents: [] })).toEqual(allIds);
  });
});
