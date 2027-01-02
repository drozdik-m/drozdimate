import { describe, expect, it } from 'vitest';
import seedEstimates from '../../../../../../specs/008-pert-estimates/seed-estimates.md?raw';
import type { ThreePointEstimate, WorkItem } from '../api';
import { expectedText, rangeText } from '../estimation/effort';
import { defaultEstimation } from '../limits';
import type { WorkItemStatus } from './pendingWorkItems';
import { totalWorkItems as totalWithSettings, type WorkItemTotals } from './workItemTotals';

/** Reads lines such as "  form 1/2/6": two spaces per level, with O/M/P where the item has an estimate of its own */
function tree(text: string, areaId = 'area'): WorkItem[] {
  const path: string[] = [];
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [id, numbers] = line.trim().split(' ');
      const depth = line.search(/\S/) / 2;
      path.length = depth;
      const parentWorkItemId = path[depth - 1] ?? null;
      path.push(id);
      return item(id, areaId, parentWorkItemId, numbers ? estimate(...(numbers.split('/').map(Number) as [number, number, number])) : null);
    });
}

const totalWorkItems = (items: readonly WorkItem[], statuses?: ReadonlyMap<string, WorkItemStatus>, previous?: WorkItemTotals) =>
  totalWithSettings(items, defaultEstimation, statuses, previous);

const estimate = (optimistic: number, mostLikely: number, pessimistic: number): ThreePointEstimate => ({ optimistic, mostLikely, pessimistic });

const item = (id: string, areaId: string, parentWorkItemId: string | null, own: ThreePointEstimate | null): WorkItem => ({
  id,
  areaId,
  parentWorkItemId,
  name: id,
  description: '',
  version: `${id}-v1`,
  estimate: own,
  estimateVersion: `${id}-e1`,
  moduleId: null,
  moduleVersion: 'm1',
});

const sample = tree(`
login
  form
    fields 1/2/6
    buttons 2/3/5
  reset
report 0/0/0`);

const nothing = { missingCount: 0, optimistic: 0, mostLikely: 0, pessimistic: 0, expected: 0 };

describe('totalWorkItems', () => {
  it('adds up the leaves below each branch, in its area and in the project', () => {
    const { branches, areas, project } = totalWorkItems([...sample, ...tree('sketches 4/4/4', 'design')]);

    expect(branches.get('form')).toEqual({ leafCount: 2, missingCount: 0, optimistic: 3, mostLikely: 5, pessimistic: 11, expected: 2.5 + 19 / 6 });
    expect(expectedText(branches.get('form')?.expected ?? 0)).toBe('5.7');
    expect(branches.get('login')).toEqual({ ...branches.get('form'), leafCount: 3, missingCount: 1 });
    expect([...branches.keys()]).toEqual(['login', 'form']);
    expect(areas.get('area')).toMatchObject({ leafCount: 4, missingCount: 1 });
    expect(areas.get('design')).toEqual({
      leafCount: 1,
      missingCount: 0,
      optimistic: 4,
      mostLikely: 4,
      pessimistic: 4,
      expected: 4,
      range: { low: 4, high: 4 },
    });
    expect(areas.get('area')).toMatchObject({ optimistic: 3, mostLikely: 5, pessimistic: 11 });
    expect(project).toMatchObject({ leafCount: 5, missingCount: 1, optimistic: 7, mostLikely: 9, pessimistic: 15 });
    expect(project.expected).toBeCloseTo(2.5 + 19 / 6 + 4, 10);
  });

  it('tells an estimate of 0 from a missing one', () => {
    expect(totalWorkItems(tree('a 0/0/0\nb')).project).toEqual({
      leafCount: 2,
      missingCount: 1,
      optimistic: 0,
      mostLikely: 0,
      pessimistic: 0,
      expected: 0,
      range: { low: 0, high: 0 },
    });
  });

  it('has the same totals however the leaves are nested', () => {
    const flat = tree('a 1/2/6\nb 2/3/5\nc 4/6/14\nd');
    const nested = tree('x\n  y\n    a 1/2/6\n    z\n      b 2/3/5\n  c 4/6/14\nd');

    const [first, second] = [totalWorkItems(flat), totalWorkItems(nested)];
    expect(second.project).toEqual(first.project);
    expect(second.areas).toEqual(first.areas);
    expect(second.branches.get('x')).toMatchObject({ leafCount: 3, optimistic: 7, mostLikely: 11, pessimistic: 25 });
  });

  it('does not count the kept estimate of a branch until it is a leaf again', () => {
    const split = tree('login 10/20/30\n  form 1/2/6');

    expect(totalWorkItems(split).project).toMatchObject({ leafCount: 1, missingCount: 0, optimistic: 1, mostLikely: 2, pessimistic: 6, expected: 2.5 });
    expect(totalWorkItems(split.slice(0, 1)).project).toMatchObject({ leafCount: 1, missingCount: 0, expected: 20 });
  });

  it('does not count rows of items that are gone', () => {
    const gone: WorkItemStatus = { isNew: false, isSaving: false, isDuplicating: false, isGone: true };
    const { project, areas } = totalWorkItems([...sample, ...tree('lost 8/8/8', 'other')], new Map([['lost', gone]]));

    expect(project).toEqual(totalWorkItems(sample).project);
    expect(areas.has('other')).toBe(false);
  });

  it('has no total for an area or a project without items', () => {
    expect(totalWorkItems([])).toEqual({ branches: new Map(), areas: new Map(), project: { leafCount: 0, ...nothing } });
  });

  it('gives areas and the project a range by the settings, and none when nothing is estimated', () => {
    const items = [...sample, ...tree('sketches 4/6/8', 'design'), ...tree('plan', 'testing')];
    const { areas, project } = totalWorkItems(items);
    const wider = totalWithSettings(items, { correlation: 1, spreadDivisor: 1, rangeConfidence: 95 });

    expect(rangeText(6, areas.get('design')?.range ?? { low: 0, high: 0 })).toBe('5.1 to 6.9');
    expect(areas.get('testing')).toEqual({ leafCount: 1, ...nothing, missingCount: 1 });
    expect(project.range?.low).toBeGreaterThan((areas.get('area')?.range?.low ?? 0) + (areas.get('design')?.range?.low ?? 0));
    expect(wider.project.range?.high).toBeGreaterThan(project.range?.high ?? Infinity);
    expect(wider.project.expected).toBe(project.expected);
    expect(wider.branches).toEqual(totalWorkItems(items).branches);
  });

  it('keeps the objects of branches whose sums did not change', () => {
    const items = [...sample, ...tree('other\n  one 1/1/1')];
    const before = totalWorkItems(items);
    const after = totalWorkItems(
      items.map((current) => (current.id === 'one' ? { ...current, estimate: estimate(2, 2, 2) } : current)),
      undefined,
      before,
    );

    expect(after.branches.get('login')).toBe(before.branches.get('login'));
    expect(after.branches.get('form')).toBe(before.branches.get('form'));
    expect(after.branches.get('other')).toMatchObject({ expected: 2 });
  });
});

/** The rows of the Markdown table below a heading, without its two header lines */
const table = (heading: string): string[][] => {
  const [, section = ''] = seedEstimates.replace(/\r/g, '').split(`\n${heading}\n`);
  return section
    .split(/\n#+ /)[0]
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.replace(/\*/g, '').trim()));
};

describe('totalWorkItems with the estimates of the Test Project', () => {
  const totals = table('## Expected totals').slice(0, 12);
  const items = totals.slice(0, -1).flatMap(([area]) => {
    const list = new Map<string, WorkItem>();
    for (const [path, ...numbers] of table(`### ${area}`)) {
      if (path === 'All 4 items') {
        [1, 2, 3, 4].forEach((number) => list.set(`${number}`, item(`${area}/${number}`, area, null, null)));
        continue;
      }
      const names = path.split(' → ');
      names.forEach((_, index) => {
        const id = [area, ...names.slice(0, index + 1)].join('/');
        const parent = index === 0 ? null : [area, ...names.slice(0, index)].join('/');
        const isLeaf = index === names.length - 1;
        const own = isLeaf && numbers[0] !== '–' ? estimate(...(numbers.map(Number) as [number, number, number])) : null;
        list.set(id, list.get(id) ?? item(id, area, parent, own));
      });
    }
    return [...list.values()];
  });
  const result = totalWorkItems(items);
  // The document is older than the separators of feature 016
  const withoutSeparators = (text: string) => text.replace(/,/g, '');
  const shown = (expected: number, isEstimated: boolean) => (isEstimated ? withoutSeparators(expectedText(expected)) : 'nothing estimated');

  it.each(totals)('%s: %s leaves, %s not estimated, %s expected, %s', (name, leaves, missing, expected, range) => {
    const total = name === 'Project' ? result.project : result.areas.get(name);

    expect(total).toMatchObject({ leafCount: Number(leaves), missingCount: Number(missing) });
    expect(shown(total?.expected ?? 0, leaves !== missing)).toBe(expected);
    expect(total?.range ? withoutSeparators(rangeText(total.expected, total.range)) : '').toBe(range);
  });

  it.each([
    ['Invoices', { optimistic: 24, mostLikely: 40, pessimistic: 88, missingCount: 0, leafCount: 2 }, '45.3'],
    ['Meter readings', { optimistic: 52, mostLikely: 92, pessimistic: 288, missingCount: 2, leafCount: 7 }, '118.0'],
  ])('the branch %s', (name, sums, expected) => {
    const branch = result.branches.get(`Backend development/${name}`);

    expect(branch).toMatchObject(sums);
    expect(expectedText(branch?.expected ?? 0)).toBe(expected);
  });
});
