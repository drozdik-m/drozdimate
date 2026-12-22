import { describe, expect, it } from 'vitest';
import {
  dropPlaces,
  dropTarget,
  isSameTarget,
  visibleSubtree,
  withoutDragged,
  type SortableTreeGroup,
  type SortableTreeRow,
} from './projectDrop';

const row = (id: string, depth: number, extra: Partial<SortableTreeRow> = {}): SortableTreeRow => ({
  id,
  label: id,
  depth,
  hasChildren: false,
  height: 0,
  ...extra,
});

const group = (id: string, rows: SortableTreeRow[], extra: Partial<SortableTreeGroup> = {}): SortableTreeGroup => ({
  id,
  label: id,
  rows,
  ...extra,
});

/** a, a1, a1x, b */
const tree = group('area', [row('a', 1), row('a1', 2), row('a1x', 3), row('b', 1)]);

const depthsAt = (groups: SortableTreeGroup[], index: number, height = 0, maxDepth = 8) => {
  const place = dropPlaces(groups, height, maxDepth).find((candidate) => candidate.index === index);
  return place && [place.minDepth, place.maxDepth];
};

describe('dropPlaces', () => {
  it('allows only level 1 at the first position of a group', () => {
    expect(depthsAt([tree], 0)).toEqual([1, 1]);
  });

  it('runs from the level of the row below to one deeper than the row above', () => {
    expect(depthsAt([tree], 1)).toEqual([2, 2]);
    expect(depthsAt([tree], 2)).toEqual([3, 3]);
    expect(depthsAt([tree], 3)).toEqual([1, 4]);
  });

  it('starts at level 1 when no row follows in the group, whatever the next group holds', () => {
    const next = group('next', [row('n', 1)]);

    expect(depthsAt([tree, next], 4)).toEqual([1, 2]);
  });

  it('keeps the dragged subtree within the deepest level', () => {
    expect(depthsAt([tree], 3, 2, 4)).toEqual([1, 2]);
  });

  it('leaves out a place where the subtree does not fit', () => {
    expect(depthsAt([tree], 2, 2, 4)).toBeUndefined();
    expect(depthsAt([tree], 1, 2, 4)).toEqual([2, 2]);
  });

  it('puts nothing under a row that takes no children', () => {
    expect(depthsAt([group('area', [row('new', 1, { childless: true })])], 1)).toEqual([1, 1]);
  });

  it('offers one place in a group without rows and in a collapsed group', () => {
    const groups = [group('empty', []), group('closed', [], { collapsed: true, lastChildId: 'z' })];

    expect(dropPlaces(groups, 0, 8)).toEqual([
      { groupId: 'empty', index: 0, minDepth: 1, maxDepth: 1 },
      { groupId: 'closed', index: 0, minDepth: 1, maxDepth: 1 },
    ]);
  });
});

describe('dropTarget', () => {
  const at = (groups: SortableTreeGroup[], index: number, depth: number) => {
    const place = dropPlaces(groups, 0, 8).find((candidate) => candidate.index === index);
    if (!place) {
      throw new Error(`No place at ${index}`);
    }
    return dropTarget(groups, place, depth);
  };

  it('is the first place of the group', () => {
    expect(at([tree], 0, 1)).toMatchObject({ parentId: null, afterId: null, position: 1 });
  });

  it('is the first child of the row above', () => {
    expect(at([tree], 3, 4)).toMatchObject({ parentId: 'a1x', afterId: null, position: 1 });
  });

  it('is a sibling of each ancestor of the row above', () => {
    expect(at([tree], 3, 3)).toMatchObject({ parentId: 'a1', afterId: 'a1x', position: 2 });
    expect(at([tree], 3, 2)).toMatchObject({ parentId: 'a', afterId: 'a1', position: 2 });
    expect(at([tree], 3, 1)).toMatchObject({ parentId: null, afterId: 'a', position: 2 });
  });

  it('moves a depth that is not allowed to the nearest allowed one', () => {
    expect(at([tree], 1, 1).depth).toBe(2);
    expect(at([tree], 3, 9).depth).toBe(4);
  });

  it('goes to the end of a collapsed branch, or after it', () => {
    const groups = [group('area', [row('a', 1, { hasChildren: true, collapsed: true, lastChildId: 'a9', height: 1 }), row('b', 1)])];

    const inside = at(groups, 1, 2);
    expect(inside).toMatchObject({ parentId: 'a', afterId: 'a9' });
    expect(inside.position).toBeUndefined();
    expect(at(groups, 1, 1)).toMatchObject({ parentId: null, afterId: 'a' });
  });

  it('goes to the end of the top level of a collapsed group', () => {
    const groups = [group('closed', [], { collapsed: true, lastChildId: 'z' })];

    expect(at(groups, 0, 5)).toMatchObject({ groupId: 'closed', parentId: null, afterId: 'z', depth: 1 });
  });
});

describe('the dragged subtree', () => {
  it('is the row and every deeper row up to the next one on its level', () => {
    expect(visibleSubtree(tree.rows, 'a')).toEqual(['a1', 'a1x']);
    expect(visibleSubtree(tree.rows, 'b')).toEqual([]);
    expect(visibleSubtree(tree.rows, 'missing')).toEqual([]);
  });

  it('is left out of the rows', () => {
    expect(withoutDragged(tree, 'a').rows.map(({ id }) => id)).toEqual(['b']);
  });
});

describe('isSameTarget', () => {
  it('compares the place in the tree, not the level or gap it was reached by', () => {
    const target = { groupId: 'area', parentId: 'a', afterId: null, depth: 2, index: 1 };

    expect(isSameTarget(target, { ...target, index: 4 })).toBe(true);
    expect(isSameTarget(target, { ...target, afterId: 'a1' })).toBe(false);
    expect(isSameTarget(target, { ...target, groupId: 'other' })).toBe(false);
  });
});
