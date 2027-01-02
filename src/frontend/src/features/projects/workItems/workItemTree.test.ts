import { describe, expect, it } from 'vitest';
import type { WorkItem } from '../api';
import {
  addWorkItem,
  ancestorsOf,
  duplicateWorkItem,
  editWorkItem,
  flattenWorkItems,
  moveWorkItem,
  nextLeaf,
  previousSiblingsOf,
  removeWorkItem,
  restoreWorkItem,
  rowsOfArea,
  subtreeOf,
} from './workItemTree';

/** Reads "a / a1 / a2" style lines: two spaces per level */
function tree(areaId: string, text: string): WorkItem[] {
  const path: string[] = [];
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const id = line.trim();
      const depth = line.search(/\S/) / 2;
      path.length = depth;
      const parentWorkItemId = path[depth - 1] ?? null;
      path.push(id);
      return { id, areaId, parentWorkItemId, name: id, description: `${id}!`, version: `${id}-v1`, estimate: null, estimateVersion: `${id}-e1`, moduleId: null, moduleVersion: `${id}-m1` };
    });
}

/** Writes the tree of an area in the same form */
function show(items: readonly WorkItem[], areaId = 'area'): string {
  return rowsOfArea(flattenWorkItems(items, new Set()), areaId)
    .rows.map(({ item, level }) => '  '.repeat(level - 1) + item.id)
    .join('\n');
}

const sample = tree(
  'area',
  `
login
  form
    fields
  reset
report`,
);
const top = { areaId: 'area', parentWorkItemId: null };

describe('flattenWorkItems', () => {
  it('lists parents before children, with levels, branches and heights', () => {
    const { rows, count, lastChildId } = rowsOfArea(flattenWorkItems(sample, new Set()), 'area');

    expect(rows.map(({ item, level, isBranch, height }) => [item.id, level, isBranch, height])).toEqual([
      ['login', 1, true, 2],
      ['form', 2, true, 1],
      ['fields', 3, false, 0],
      ['reset', 2, false, 0],
      ['report', 1, false, 0],
    ]);
    expect(count).toBe(5);
    expect(lastChildId).toBe('report');
  });

  it('hides the subtree of a collapsed branch and counts it on all levels', () => {
    const { rows, count } = rowsOfArea(flattenWorkItems(sample, new Set(['login', 'report'])), 'area');

    expect(rows.map(({ item, collapsed, hiddenCount }) => [item.id, collapsed, hiddenCount])).toEqual([
      ['login', true, 3],
      ['report', false, 0],
    ]);
    expect(rows[0]).toMatchObject({ height: 2, lastChildId: 'reset' });
    expect(count).toBe(5);
  });

  it('keeps areas apart and has none for an area without items', () => {
    const areas = flattenWorkItems([...sample, ...tree('design', 'sketches')], new Set());

    expect(rowsOfArea(areas, 'design').rows.map(({ item }) => item.id)).toEqual(['sketches']);
    expect(rowsOfArea(areas, 'delivery')).toEqual({ rows: [], count: 0, lastChildId: null });
  });

  it('follows the order of the list among siblings, wherever their parents are', () => {
    const mixed = [sample[3], sample[4], sample[1], sample[2], sample[0]];

    expect(show(mixed)).toBe('report\nlogin\n  reset\n  form\n    fields');
  });
});

describe('reading the tree', () => {
  it('finds a subtree, ancestors and earlier siblings', () => {
    expect(subtreeOf(sample, 'login').map(({ id }) => id)).toEqual(['login', 'form', 'fields', 'reset']);
    expect(subtreeOf(sample, 'missing')).toEqual([]);
    expect(ancestorsOf(sample, 'fields')).toEqual(['form', 'login']);
    expect(previousSiblingsOf(tree('area', 'a\nb\nc'), 'c')).toEqual(['b', 'a']);
  });
});

describe('addWorkItem', () => {
  const added = (parentWorkItemId: string | null): WorkItem => ({ ...sample[0], id: 'new', parentWorkItemId });

  it('adds after the last sibling, at any level', () => {
    expect(show(addWorkItem(sample, added(null)))).toMatch(/report\nnew$/);
    expect(show(addWorkItem(sample, added('form')))).toContain('    fields\n    new\n  reset');
  });

  it('adds nothing under a missing parent', () => {
    expect(addWorkItem(sample, added('gone'))).toBe(sample);
  });
});

describe('editWorkItem', () => {
  it('changes only the one item and keeps the identity of the others', () => {
    const edited = editWorkItem(sample, 'form', { name: 'Sign-in form' });

    expect(edited[1]).toMatchObject({ name: 'Sign-in form', description: 'form!' });
    expect(edited[0]).toBe(sample[0]);
    expect(editWorkItem(sample, 'gone', { name: 'x' })).toBe(sample);
  });
});

describe('removeWorkItem', () => {
  it('removes the whole subtree', () => {
    expect(show(removeWorkItem(sample, 'login'))).toBe('report');
    expect(removeWorkItem(sample, 'gone')).toBe(sample);
  });
});

describe('moveWorkItem', () => {
  it('moves among siblings, to the first place and after another', () => {
    expect(show(moveWorkItem(sample, 'report', top, null))).toBe('report\nlogin\n  form\n    fields\n  reset');
    expect(show(moveWorkItem(sample, 'form', { ...top, parentWorkItemId: 'login' }, 'reset'))).toBe('login\n  reset\n  form\n    fields\nreport');
  });

  it('moves a subtree under another item and out to the top level', () => {
    expect(show(moveWorkItem(sample, 'login', { ...top, parentWorkItemId: 'report' }, null))).toBe(
      'report\n  login\n    form\n      fields\n    reset',
    );
    expect(show(moveWorkItem(sample, 'form', top, 'login'))).toBe('login\n  reset\nform\n  fields\nreport');
  });

  it('moves the whole subtree into another area', () => {
    const moved = moveWorkItem(sample, 'login', { areaId: 'design', parentWorkItemId: null }, null);

    expect(show(moved)).toBe('report');
    expect(show(moved, 'design')).toBe('login\n  form\n    fields\n  reset');
  });

  it.each([
    ['into itself', 'login', { ...top, parentWorkItemId: 'fields' }, null],
    ['under a missing parent', 'login', { ...top, parentWorkItemId: 'gone' }, null],
    ['after a missing neighbor', 'login', top, 'gone'],
    ['after an item that is not a sibling there', 'report', top, 'form'],
    ['of a missing item', 'gone', top, null],
  ])('changes nothing for a move %s', (_, id, place, afterId) => {
    expect(moveWorkItem(sample, id, place, afterId)).toBe(sample);
  });
});

describe('duplicateWorkItem', () => {
  it('copies the subtree as the next sibling, with descriptions', () => {
    const copied = duplicateWorkItem(
      sample,
      'form',
      new Map([
        ['form', 'form2'],
        ['fields', 'fields2'],
      ]),
    );

    expect(show(copied)).toBe('login\n  form\n    fields\n  form2\n    fields2\n  reset\nreport');
    expect(copied.find(({ id }) => id === 'fields2')).toMatchObject({ name: 'fields', description: 'fields!' });
  });
});

describe('estimates of a copied, removed and restored subtree', () => {
  const kept = { optimistic: 10, mostLikely: 20, pessimistic: 30 };
  const own = { optimistic: 1, mostLikely: 2, pessimistic: 6 };
  /** `form` keeps an estimate from the time before it had a child */
  const estimated = sample.map((item) => ({ ...item, estimate: item.id === 'form' ? kept : item.id === 'fields' ? own : null }));
  const estimates = (items: readonly WorkItem[]) => items.map((item) => [item.id, item.estimate, item.estimateVersion]);

  it('gives the copies the estimates, also a kept one, without their versions', () => {
    const copied = duplicateWorkItem(estimated, 'login', new Map(sample.map(({ id }) => [id, `${id}2`])));

    expect(estimates(subtreeOf(copied, 'login2'))).toEqual([
      ['login2', null, ''],
      ['form2', kept, ''],
      ['fields2', own, ''],
      ['reset2', null, ''],
    ]);
    expect(estimates(subtreeOf(copied, 'login'))).toEqual(estimates(subtreeOf(estimated, 'login')));
  });

  it('brings them back with a restored subtree', () => {
    const restored = restoreWorkItem(removeWorkItem(estimated, 'form'), subtreeOf(estimated, 'form'), [], 8);

    expect(estimates(subtreeOf(restored, 'form'))).toEqual(estimates(subtreeOf(estimated, 'form')));
  });
});

describe('nextLeaf', () => {
  const [first, second] = [tree('area', 'login\n  form\n    fields\n  reset\nreport'), tree('other', 'billing\n  invoices\nhosting')];
  /** The visible rows of both areas, one after the other, as the page shows them */
  const rows = (...collapsed: string[]) => {
    const areas = flattenWorkItems([...first, ...second], new Set(collapsed));
    return ['area', 'other'].flatMap((id) => (collapsed.includes(id) ? [] : rowsOfArea(areas, id).rows));
  };
  const next = (id: string, visible = rows(), canEstimate: (id: string) => boolean = () => true) => nextLeaf(visible, id, canEstimate);

  it('leads through the leaves on every level and skips branches', () => {
    expect([next('fields'), next('reset')]).toEqual(['reset', 'report']);
  });

  it('starts at a branch too, and goes on into it', () => {
    expect(next('login')).toBe('fields');
  });

  it('goes on in the next area, and ends after the last leaf', () => {
    expect(next('report')).toBe('invoices');
    expect(next('hosting')).toBeUndefined();
  });

  it('skips what is collapsed', () => {
    expect(next('login', rows('form'))).toBe('reset');
    expect(next('login', rows('login'))).toBe('report');
    expect(next('report', rows('other'))).toBeUndefined();
  });

  it('skips rows that cannot be estimated', () => {
    expect(next('fields', rows(), (id) => id !== 'reset')).toBe('report');
    expect(next('fields', rows(), () => false)).toBeUndefined();
  });

  it('leads nowhere from a row that is not shown', () => {
    expect(next('fields', rows('form'))).toBeUndefined();
  });
});

describe('restoreWorkItem', () => {
  const restore = (from: readonly WorkItem[], id: string, items: readonly WorkItem[] = removeWorkItem(from, id), maxLevels = 8) =>
    show(restoreWorkItem(items, subtreeOf(from, id), previousSiblingsOf(from, id), maxLevels));

  it.each(['login', 'form', 'fields', 'reset', 'report'])('puts %s back where it was', (id) => {
    expect(restore(sample, id)).toBe(show(sample));
  });

  it('goes after the nearest earlier sibling that is still there', () => {
    const row = tree('area', 'a\nb\nc\nd');

    expect(restore(row, 'c', removeWorkItem(removeWorkItem(row, 'c'), 'b'))).toBe('a\nc\nd');
    expect(restore(row, 'b', removeWorkItem(removeWorkItem(row, 'b'), 'a'))).toBe('b\nc\nd');
  });

  it('goes to the end of the top level without its parent, or when it would be too deep there', () => {
    expect(restore(sample, 'form', removeWorkItem(sample, 'login'))).toBe('report\nform\n  fields');
    expect(restore(sample, 'form', removeWorkItem(sample, 'form'), 2)).toBe('login\n  reset\nreport\nform\n  fields');
  });

  it('changes nothing when the item is there already', () => {
    expect(restoreWorkItem(sample, subtreeOf(sample, 'form'), [], 8)).toBe(sample);
  });
});
