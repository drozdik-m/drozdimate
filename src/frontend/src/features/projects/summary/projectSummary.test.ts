import { describe, expect, it } from 'vitest';
import { plainNumber } from '@/lib/numbers';
import { plainSpaces } from '@/test/plainSpaces';
import { testProject } from '@/test/testProject';
import type { WorkItemStatus } from '../workItems/pendingWorkItems';
import { boundary, exampleProject } from '../variants/variantSamples';
import { effortIn, effortUnits, effortWithUnit, rangeWithUnit, sumIn } from './effortUnit';
import { summarize, type EffortNumbers, type FinalNumber, type ProjectSummary, type ShareStatus } from './projectSummary';
import {
  areasWith,
  exactly,
  idOf,
  riskOf,
  sourcesOf,
  testProjectSources,
  testProjectSummary,
  workItem,
  type Numbers,
  type SampleLists,
} from './summarySamples';
import { todosOf } from './todos';

/** With everything loaded, every part is there */
const summaryOf = (lists: SampleLists) => summarize(sourcesOf(lists)) as { [Part in keyof ProjectSummary]-?: NonNullable<ProjectSummary[Part]> };

const mh = (effort: number | null | undefined) => (typeof effort === 'number' ? effortIn('mh', effort) : null);
const percent = mh;

const shownNumbers = (numbers: EffortNumbers | null | undefined) =>
  numbers && [sumIn('mh', numbers.min), sumIn('mh', numbers.mostLikely), sumIn('mh', numbers.max), mh(numbers.average), mh(numbers.expected)].join(' ');

const shownFinal = (final: FinalNumber | undefined) => final && [final.expected, final.low, final.high].map(mh).join(' ');

describe('the final numbers', () => {
  it.each([
    [0, '1,000.0 900.0 1,100.0'],
    [20, '1,200.0 1,080.0 1,320.0'],
    [100, '2,000.0 1,800.0 2,200.0'],
  ])('raise the number and both ends of its range by a warranty of %i %%', (warranty, expected) => {
    // One item with a range of 900 to 1100: 1.282 × gap ÷ 6 = 100
    const half = 300 / 1.282;
    const { final } = summaryOf({ workItems: [workItem('A', [1000 - half, 1000, 1000 + half])], warranty }).estimate;

    expect(shownFinal(final?.withoutWarranty)).toBe('1,000.0 900.0 1,100.0');
    expect(shownFinal(final?.withWarranty)).toBe(expected);
  });

  it.each([
    ['without areas', { areas: areasWith() }, 0],
    ['without work items', {}, 0],
    ['without an estimate', { workItems: [workItem('A', null)] }, 1],
  ])('are missing in a project %s, also when a risk has an own impact', (_, lists, leafCount) => {
    const summary = summaryOf({ ...lists, risks: [riskOf('R1', ['possible', 'major'], { impactMh: 100 })] });

    expect(summary.estimate).toEqual({ leafCount, missingCount: leafCount, final: null });
    expect(summary.table.totals).toBeNull();
    expect(summary.riskRange.cases).toEqual([]);
    expect(summary.reserve).toMatchObject({ effort: 40, share: null });
    expect(summary.workItemsThatStandOut).toMatchObject({ entries: [], limit: null });
    expect(summary.risksThatStandOut).toMatchObject({ entries: [], limit: null });
  });

  it('are 0 in a project of 0 MH, in which nothing is divided by 0', () => {
    const summary = summaryOf({ workItems: [exactly(0)], risks: [riskOf('R1', ['possible', 'major'], { impactMh: 100 })] });

    expect(shownFinal(summary.estimate.final?.withWarranty)).toBe('0.0 0.0 0.0');
    expect(summary.table.areas[0]).toMatchObject({ actualShare: null, status: null, difference: null });
    expect(shownNumbers(summary.table.areas[0].numbers)).toBe('0 0 0 0.0 0.0');
    expect(summary.reserve).toMatchObject({ effort: 40, share: null });
    expect(summary.riskRange.cases.map(({ withWarranty }) => withWarranty)).toEqual([0, 40, 100]);
    expect(summary.workItemsThatStandOut).toMatchObject({ entries: [], limit: null });
    expect(summary.risksThatStandOut).toMatchObject({ entries: [], limit: null });
  });
});

describe('the possible risk range', () => {
  it('adds the risks to both final numbers without raising the warranty', () => {
    const { riskRange, reserve } = summaryOf({
      workItems: [exactly(1000)],
      risks: [riskOf('R1', ['possible', 'moderate']), riskOf('R5', ['likely', 'severe'], { impactMh: 0 }), riskOf('R6', null, { impactMh: 500 })],
    });

    expect(riskRange.cases.map(({ kind, extraEffort, withoutWarranty, withWarranty }) => [kind, ...[extraEffort, withoutWarranty, withWarranty].map(mh)])).toEqual([
      ['noneHappens', '0.0', '1,000.0', '1,200.0'],
      ['onAverage', '12.0', '1,012.0', '1,212.0'],
      ['allHappen', '30.0', '1,030.0', '1,230.0'],
    ]);
    expect(riskRange).toMatchObject({ riskCount: 3, notRatedCount: 1 });
    expect(reserve.share).toBeCloseTo(1.2, 9);
  });

  it.each([
    ['no risks', []],
    ['only risks that are not rated', [riskOf('R1', null, { impactMh: 500 })]],
  ])('has no cases with %s', (_, risks) => {
    const { riskRange, reserve } = summaryOf({ workItems: [exactly(1000)], risks });

    expect(riskRange.cases).toEqual([]);
    expect(reserve).toMatchObject({ effort: null, share: null });
  });
});

describe('the table by area', () => {
  it('adds up the estimated leaves of an area', () => {
    const { table } = summaryOf({
      areas: areasWith(60, 40),
      workItems: [
        workItem('Branch', [900, 900, 900]),
        workItem('A', [1, 2, 6], { parentWorkItemId: 'Branch' }),
        workItem('B', [2.5, 3, 8], { parentWorkItemId: 'Branch' }),
        workItem('C', null),
        workItem('D', [4, 4, 4], { areaId: 'area-2' }),
      ],
    });

    expect(shownNumbers(table.areas[0].numbers)).toBe('3.5 5 14 7.5 6.3');
    expect(table.areas[0]).toMatchObject({ leafCount: 3, missingCount: 1 });
    expect(table).toMatchObject({ leafCount: 4, missingCount: 1 });
  });

  it.each([
    [0, '0 0 0 0.0 0.0', '100 200 600 300.0 250.0'],
    [20, '20 40 120 60.0 50.0', '120 240 720 360.0 300.0'],
    [100, '100 200 600 300.0 250.0', '200 400 1,200 600.0 500.0'],
  ])('takes a warranty of %i %% in every column', (warranty, ofWarranty, withWarranty) => {
    const { totals } = summaryOf({ workItems: [workItem('A', [100, 200, 600])], warranty }).table;

    expect(shownNumbers(totals?.withoutWarranty)).toBe('100 200 600 300.0 250.0');
    expect(shownNumbers(totals?.warranty)).toBe(ofWarranty);
    expect(shownNumbers(totals?.withWarranty)).toBe(withWarranty);
  });

  it.each<[number, string, number, ShareStatus]>([
    [13.04, '13.0', 3, 'onTarget'],
    [13.05, '13.1', 3.1, 'bitOff'],
    [7, '7.0', -3, 'onTarget'],
    [6.9, '6.9', -3.1, 'bitOff'],
    [20.04, '20.0', 10, 'bitOff'],
    [20.05, '20.1', 10.1, 'farOff'],
    [10, '10.0', 0, 'onTarget'],
  ])('judges a share of %d %% with a target of 10 %% as it is shown', (share, shown, difference, status) => {
    // In a project of 100 MH, man-hours are percent
    const [area] = summaryOf({ areas: areasWith(10, 90), workItems: [exactly(share), exactly(100 - share, { areaId: 'area-2' })] }).table.areas;

    expect(percent(area.actualShare)).toBe(shown);
    expect(area).toMatchObject({ status, difference });
  });

  it('judges no area while the targets do not total 100 %', () => {
    const { table } = summaryOf({ areas: areasWith(10, 80), workItems: [exactly(13.05), exactly(86.95, { areaId: 'area-2' })] });

    expect(table.shareTotal).toBe(90);
    expect(percent(table.areas[0].actualShare)).toBe('13.1');
    expect(table.areas[0]).toMatchObject({ status: null, difference: null });
  });

  it('does not judge an area without an estimate, and still judges the others', () => {
    const { areas } = summaryOf({ areas: areasWith(70, 20, 10), workItems: [exactly(100), workItem('B', null, { areaId: 'area-2' })] }).table;

    expect(areas[0]).toMatchObject({ actualShare: 100, status: 'farOff', difference: 30 });
    expect(areas[1]).toMatchObject({ leafCount: 1, missingCount: 1, numbers: null, actualShare: null, status: null });
    expect(areas[2]).toMatchObject({ leafCount: 0, missingCount: 0, numbers: null, actualShare: null, status: null });
  });
});

describe('work items that stand out', () => {
  // The table of FR-016
  it.each<[Numbers, boolean]>([
    [[10, 20, 60], true],
    [[180, 200, 220], false],
    [[1, 2, 21], false],
    [[20, 30, 50], false],
    [[15, 30, 45], true],
  ])('have a gap that is wide for the project and for themselves: %j', (numbers, standsOut) => {
    const [optimistic, mostLikely, pessimistic] = numbers;
    const rest = 1000 - (optimistic + 4 * mostLikely + pessimistic) / 6;
    const { entries, limit, checkedCount } = summaryOf({ workItems: [workItem('A', numbers), exactly(rest)] }).workItemsThatStandOut;

    expect(entries.map(({ name }) => name)).toEqual(standsOut ? ['A'] : []);
    expect(limit).toBeCloseTo(30, 6);
    expect(checkedCount).toBe(2);
  });

  it('are listed by their gap, equal ones in the order of their section, each with its place', () => {
    // The gap of A and D is the same number from other decimals
    const areas = areasWith(50, 50);
    const { entries } = summaryOf({
      areas: { ...areas, items: [...areas.items].reverse() },
      workItems: [
        workItem('Branch', null),
        workItem('A', [0.1, 10, 70.4], { parentWorkItemId: 'Branch' }),
        workItem('B', [0, 10, 90]),
        workItem('C', null),
        workItem('D', [0.3, 10, 70.6], { areaId: 'area-2' }),
      ],
    }).workItemsThatStandOut;

    expect(entries.map(({ name, place }) => `${place} › ${name}`)).toEqual(['Area 1 › B', 'Area 2 › D', 'Area 1 › Branch › A']);
    // The ends of the bar
    expect(entries.map(({ min, max }) => [min, max])).toEqual([[0, 90], [0.3, 70.6], [0.1, 70.4]]);
  });

  it('leave out rows that are gone, and have no id while they are not stored', () => {
    const sources = sourcesOf({ workItems: [workItem('A', [0, 10, 90]), workItem('B', [0, 10, 90])] });
    const statuses = new Map<string, WorkItemStatus>([['A', { isNew: false, isSaving: false, isDuplicating: false, isGone: true }]]);
    const summary = summarize({ ...sources, workItems: { items: sources.workItems?.items ?? [], statuses, idOf: () => undefined } });

    expect(summary.workItemsThatStandOut).toMatchObject({ checkedCount: 1, entries: [{ name: 'B', id: undefined }] });
  });
});

describe('risks that stand out', () => {
  it.each([
    [riskOf('R', ['possible', 'moderate']), '12.0'],
    [riskOf('R', ['likely', 'minor']), null],
    [riskOf('R', ['possible', 'minor'], { impactMh: 25 }), '10.0'],
    [riskOf('R', ['possible', 'minor'], { impactMh: 24.99 }), null],
    [riskOf('R', ['likely', 'severe'], { impactMh: 0 }), null],
    [riskOf('R', null, { impactMh: 500 }), null],
  ])('expect at least 1 %% of the project: case %#', (risk, expected) => {
    const { entries, limit } = summaryOf({ workItems: [exactly(1000)], risks: [risk] }).risksThatStandOut;

    expect(entries.map((entry) => mh(entry.expected))).toEqual(expected === null ? [] : [expected]);
    expect(limit).toBeCloseTo(10, 6);
  });

  it('are listed by their expected extra effort, equal ones in their order', () => {
    const { entries, checkedCount } = summaryOf({
      workItems: [exactly(1000)],
      risks: [riskOf('R1', ['possible', 'major']), riskOf('R2', ['likely', 'major']), riskOf('R3', ['possible', 'severe'], { impactMh: 100 }), riskOf('R4', null)],
    }).risksThatStandOut;

    expect(entries.map(({ text, expected, impact, shareOfProject }) => `${text}: ${[expected, impact, shareOfProject].map(mh).join(' ')}`)).toEqual([
      'R2: 70.0 100.0 7.0',
      'R1: 40.0 100.0 4.0',
      'R3: 40.0 100.0 4.0',
    ]);
    expect(checkedCount).toBe(3);
  });
});

describe('a list that is missing', () => {
  it('leaves out only the parts that need it', () => {
    const missing = (list: 'areas' | 'workItems' | 'risks' | 'boundaries' | 'documents') =>
      Object.entries(summarize({ ...testProjectSources, [list]: undefined }))
        .filter(([, part]) => part === undefined)
        .map(([name]) => name);

    expect(missing('areas')).toEqual(['table', 'workItemsThatStandOut']);
    expect(missing('workItems')).toEqual(['estimate', 'riskRange', 'table', 'workItemsThatStandOut', 'risksThatStandOut', 'reserve']);
    expect(missing('risks')).toEqual(['riskRange', 'risksThatStandOut', 'risks', 'reserve']);
    expect(missing('boundaries')).toEqual(['boundaries']);
    expect(missing('documents')).toEqual([]);
  });

  it('shows no expected extra effort of a risk without the work items, except for an own impact', () => {
    const risks = [riskOf('R1', ['possible', 'major']), riskOf('R2', ['possible', 'major'], { impactMh: 100 })];
    const { risks: overview } = summarize({ ...sourcesOf({ risks }), workItems: undefined });

    expect(overview?.rated.map(({ expected }) => expected)).toEqual([null, 40]);
    expect(overview?.projectEffort).toBeUndefined();
  });
});

describe('a variant', () => {
  const sources = { ...sourcesOf({ workItems: exampleProject.workItems.map((item) => ({ ...item, areaId: 'area-1' })), risks: exampleProject.risks }), boundaries: { items: [boundary('In', null), boundary('Out', 'Profile picture')], idOf } };

  // 018 FR-033
  it.each([
    ['Basic user', { moduleIds: ['Sign-in'] }, 3, ['32.0', '38.4'], '5.3', ['1', '3'], ['In']],
    ['Full user management', { moduleIds: ['Sign-in', 'Profile picture'] }, 5, ['56.0', '67.2'], '10.2', ['1', '2', '3'], ['In', 'Out']],
    ['all work', null, 6, ['78.0', '93.6'], '11.1', ['1', '2', '3'], ['In', 'Out']],
  ])('has only its own entries: %s', (_, variant, leafCount, final, reserve, risks, boundaries) => {
    const summary = summarize({ ...sources, variant });

    expect(summary.estimate?.leafCount).toBe(leafCount);
    expect([mh(summary.estimate?.final?.withoutWarranty.expected), mh(summary.estimate?.final?.withWarranty.expected)]).toEqual(final);
    expect(mh(summary.reserve?.effort)).toBe(reserve);
    expect(summary.risks?.rated.map(({ id }) => id).sort()).toEqual(risks);
    expect(summary.boundaries?.map(({ text }) => text)).toEqual(boundaries);
  });

  it('gives no number while it is not known, or while its risks cannot be told', () => {
    const { gaps, ...parts } = summarize({ ...sources, variant: undefined });
    expect(Object.values(parts).every((part) => part === undefined)).toBe(true);
    expect(gaps.hasNoRisks).toBe(false);

    expect(summarize({ ...sources, variant: { moduleIds: [] }, workItems: undefined }).risks).toBeUndefined();
  });
});

describe('the Test Project', () => {
  const { estimate, table, riskRange, risks, reserve, workItemsThatStandOut, risksThatStandOut, boundaries } = testProjectSummary;

  // FR-028
  it('has the table of the specification', () => {
    expect(
      table?.areas.map(({ name, numbers, actualShare, target, status, difference }) =>
        [name, shownNumbers(numbers), percent(actualShare), target, status, difference].join(' | '),
      ),
    ).toEqual([
      'Analysis | 112 188 392 230.7 209.3 | 8.3 | 10 | onTarget | -1.7',
      'UX and UI design | 132 204 384 240.0 222.0 | 8.8 | 8 | onTarget | 0.8',
      'Architecture | 44 80 200 108.0 94.0 | 3.7 | 5 | onTarget | -1.3',
      'Backend development | 244 420 1,016 560.0 490.0 | 19.4 | 25 | bitOff | -5.6',
      'Frontend development | 260 436 916 537.3 486.7 | 19.2 | 20 | onTarget | -0.8',
      'Integrations | 112 192 496 266.7 229.3 | 9.1 | 8 | onTarget | 1.1',
      'Data migration |  |  | 4 |  | ',
      'Testing | 256 464 984 568.0 516.0 | 20.4 | 8 | farOff | 12.4',
      'DevOps and infrastructure | 64 108 264 145.3 126.7 | 5.0 | 4 | onTarget | 1',
      'Project management | 122.25 148 216 162.1 155.0 | 6.1 | 5 | onTarget | 1.1',
      'Documentation, training and handover to customer care |  |  | 3 |  | ',
      'Others |  |  | 0 |  | ',
    ]);
    expect(Object.values(table?.totals ?? {}).map(shownNumbers)).toEqual([
      '1,346.25 2,240 4,868 2,818.1 2,529.0',
      '269.25 448 973.6 563.6 505.8',
      '1,615.5 2,688 5,841.6 3,381.7 3,034.9',
    ]);
    expect(table).toMatchObject({ shareTotal: 100, leafCount: 100, missingCount: 14 });
  });

  it('has the final numbers and the risk range of the specification', () => {
    const { withoutWarranty, withWarranty } = estimate?.final ?? {};
    const inBoth = (final: FinalNumber | undefined) => final && effortUnits.map((unit) => plainSpaces(`${effortWithUnit(unit, final.expected)}, ${rangeWithUnit(unit, final.expected, final)}`));

    expect(inBoth(withoutWarranty)).toEqual(['2,529.0 MH, 2,179 to 2,879 MH', '316.1 MD, 272 to 360 MD']);
    expect(inBoth(withWarranty)).toEqual(['3,034.9 MH, 2,614 to 3,455 MH', '379.4 MD, 327 to 432 MD']);
    expect(riskRange?.cases.map(({ extraEffort, withoutWarranty: without, withWarranty: withIt }) => [extraEffort, without, withIt].map(mh).join(' '))).toEqual([
      '0.0 2,529.0 3,034.9',
      '404.6 2,933.6 3,439.4',
      '1,460.4 3,989.4 4,495.2',
    ]);
  });

  it('has the entries that stand out and the risk numbers of the specification', () => {
    expect(workItemsThatStandOut?.entries.map(({ name, gap, expected }) => `${name}: ${mh(gap)} ${mh(expected)}`)).toEqual([
      'Bug fixing: 280.0 180.0',
      'Acceptance testing with the utility: 120.0 86.7',
      'Suspected leak: 112.0 37.3',
      'Receive invoices: 112.0 66.7',
      'Automated end-to-end tests: 104.0 78.7',
      'Moving house: 96.0 64.0',
      'Functional requirements: 80.0 69.3',
      'Design system: 80.0 69.3',
      'Send a reading: 80.0 56.0',
    ]);
    expect([mh(workItemsThatStandOut?.limit), workItemsThatStandOut?.checkedCount]).toEqual(['75.9', 86]);
    expect(risksThatStandOut?.entries.map(({ key, expected }) => `R${testProjectSources.risks?.items.findIndex(({ id }) => id === key)}: ${mh(expected)}`)).toEqual([
      'R3: 177.0',
      'R5: 101.2',
      'R1: 48.0',
      'R4: 31.6',
    ]);
    expect([mh(risksThatStandOut?.limit), risksThatStandOut?.checkedCount]).toEqual(['25.3', 9]);
    expect(risks).toMatchObject({ countByLevel: { high: 3, medium: 2, low: 4 }, notRatedCount: 2 });
    expect([mh(reserve?.effort), percent(reserve?.share)]).toEqual(['404.6', '16.0']);
  });

  // "Expected numbers" of 018 seed-modules.md
  it.each([
    ['Basic portal', 79, 8, '2,141.7 MH, 1,847 to 2,437 MH', '2,570.1 MH, 2,216 to 2,924 MH', '280.6', [8, 2], [4, 3, 3], 11, 'R4 R6 R5'],
    ['Portal with payments', 92, 10, '2,390.4 MH, 2,060 to 2,721 MH', '2,868.5 MH, 2,472 to 3,265 MH', '361.1', [9, 2], [5, 4, 3], 11, 'R4 R6 R2 R5'],
    ['Complete portal', 100, 14, '2,529.0 MH, 2,179 to 2,879 MH', '3,034.9 MH, 2,614 to 3,455 MH', '404.6', [11, 2], [5, 5, 4], 9, 'R4 R6 R2 R5'],
  ])('has the numbers of %s', (name, leafCount, missingCount, without, withIt, reserveEffort, riskCounts, boundaryCounts, standOutCount, risksInOrder) => {
    const variant = testProject.variants.find((one) => one.name === name);
    const ofVariant = summarize({ ...testProjectSources, variant });
    const shown = (final: FinalNumber | undefined) => final && plainSpaces(`${effortWithUnit('mh', final.expected)}, ${rangeWithUnit('mh', final.expected, final)}`);

    expect(ofVariant.estimate).toMatchObject({ leafCount, missingCount });
    expect(shown(ofVariant.estimate?.final?.withoutWarranty)).toBe(without);
    expect(shown(ofVariant.estimate?.final?.withWarranty)).toBe(withIt);
    expect(mh(ofVariant.reserve?.effort)).toBe(reserveEffort);
    const byLevel = Object.values(ofVariant.risks?.countByLevel ?? {}).reduce((sum, count) => sum + count, 0);
    expect([byLevel + (ofVariant.risks?.notRatedCount ?? 0), ofVariant.risks?.notRatedCount]).toEqual(riskCounts);
    expect((['constraint', 'assumption', 'exclusion'] as const).map((type) => ofVariant.boundaries?.filter((one) => one.type === type).length)).toEqual(boundaryCounts);
    expect(ofVariant.table?.areas.filter(({ status }) => status === 'farOff').map((area) => area.name)).toEqual(['Testing']);
    expect(ofVariant.workItemsThatStandOut?.entries).toHaveLength(standOutCount);
    expect(ofVariant.risksThatStandOut?.entries.map(({ id }) => `R${plainNumber(testProject.risks.findIndex((risk) => risk.id === id) + 1)}`).join(' ')).toBe(risksInOrder);
    // Of the whole project, so every variant has it
    expect(todosOf(ofVariant, testProject.areas)).toContainEqual({ kind: 'describeModules', count: 1 });
  });

  it('has the same numbers in the variant with every module as for all work', () => {
    expect(summarize({ ...testProjectSources, variant: testProject.variants[2] })).toEqual(testProjectSummary);
  });

  it('has one boundary with an outdated source', () => {
    expect(boundaries?.filter(({ hasOutdatedSource }) => hasOutdatedSource)).toHaveLength(1);
  });
});
