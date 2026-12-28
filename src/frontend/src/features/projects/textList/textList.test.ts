import { describe, expect, it } from 'vitest';
import { addItems, duplicateItem, editItem, insertItem, moveItem, oneGroup, previousOf, removeItem, type Grouping, type TextItem } from './textList';

interface Entry extends TextItem {
  group: string;
}

const entry = (id: string, group = 'x'): Entry => ({ id, group, text: id, description: '', version: 'v1' });
const byGroup: Grouping<Entry, string> = { of: ({ group }) => group, into: (item, group) => (item.group === group ? item : { ...item, group }) };

const shown = (items: readonly Entry[]) =>
  ['x', 'y', 'z'].map((group) =>
    items
      .filter((item) => item.group === group)
      .map(({ id }) => id)
      .join(' '),
  );

describe('a list with several groups', () => {
  // The groups are mixed on purpose: only the order within a group counts
  const list = [entry('x1'), entry('y1', 'y'), entry('x2'), entry('y2', 'y'), entry('x3')];

  it('adds after the last one of the group, in order', () => {
    expect(shown(addItems(list, [entry('x4'), entry('x5')]))).toEqual(['x1 x2 x3 x4 x5', 'y1 y2', '']);
  });

  it('edits one entry and keeps the other objects', () => {
    const next = editItem(list, 'y1', { text: 'New' });

    expect(next[1]).toEqual({ ...list[1], text: 'New' });
    expect(next.filter((item, index) => item === list[index])).toHaveLength(4);
  });

  it('removes one entry', () => {
    expect(shown(removeItem(list, 'x2'))).toEqual(['x1 x3', 'y1 y2', '']);
  });

  it.each([
    ['x3', ['x2', 'x1']],
    ['y2', ['y1']],
    ['x1', []],
    ['unknown', []],
  ])('finds the ones of the same group before %s, nearest first', (id, previous) => {
    expect(previousOf(list, id, byGroup)).toEqual(previous);
  });

  it.each<[string, string, string[], string[]]>([
    ['x1', 'x', ['x2'], ['x2 x1 x3', 'y1 y2', '']],
    ['x3', 'x', [], ['x3 x1 x2', 'y1 y2', '']],
    ['y1', 'y', ['y2'], ['x1 x2 x3', 'y2 y1', '']],
    ['x2', 'y', ['y1'], ['x1 x3', 'y1 x2 y2', '']],
    ['x2', 'y', [], ['x1 x3', 'x2 y1 y2', '']],
    ['x2', 'z', [], ['x1 x3', 'y1 y2', 'x2']],
    // The nearest neighbor is gone, or in another group now
    ['x2', 'y', ['gone', 'x1', 'y2'], ['x1 x3', 'y1 y2 x2', '']],
    ['unknown', 'y', [], ['x1 x2 x3', 'y1 y2', '']],
  ])('moves %s to %s after %j', (id, group, afterIds, expected) => {
    expect(shown(moveItem(list, id, group, afterIds, byGroup))).toEqual(expected);
  });

  it.each([
    ['x1', ['x1 copy x2 x3', 'y1 y2', '']],
    ['x3', ['x1 x2 x3 copy', 'y1 y2', '']],
    ['y1', ['x1 x2 x3', 'y1 copy y2', '']],
    ['unknown', ['x1 x2 x3', 'y1 y2', '']],
  ])('puts a copy of %s after it', (id, expected) => {
    expect(shown(duplicateItem(list, id, 'copy', byGroup))).toEqual(expected);
  });

  it('copies everything but the version, and keeps the other objects', () => {
    const detailed = { ...entry('x2'), description: 'Why' };
    const next = duplicateItem([list[0], detailed], 'x2', 'copy', byGroup);

    expect(next).toEqual([list[0], detailed, { ...detailed, id: 'copy', version: '' }]);
    expect(next[1]).toBe(detailed);
  });

  it('puts a restored entry back, else first in its group', () => {
    const restored = entry('back');

    expect(shown(insertItem(list, restored, ['x2', 'x1'], byGroup))[0]).toBe('x1 x2 back x3');
    expect(shown(insertItem(list, restored, ['gone', 'x1'], byGroup))[0]).toBe('x1 back x2 x3');
    expect(shown(insertItem(list, restored, ['y1'], byGroup))[0]).toBe('back x1 x2 x3');
  });
});

describe('a list with one group', () => {
  const list = [entry('1'), entry('2'), entry('3')];
  const ids = (items: readonly Entry[]) => items.map(({ id }) => id).join(' ');

  it('finds all entries before one, nearest first', () => {
    expect(previousOf(list, '3', oneGroup())).toEqual(['2', '1']);
  });

  it.each([
    ['1', ['3'], '2 3 1'],
    ['3', ['1'], '1 3 2'],
    ['3', [], '3 1 2'],
    ['1', ['gone', '2'], '2 1 3'],
  ])('moves %s after %j', (id, afterIds, expected) => {
    const next = moveItem(list, id, undefined, afterIds, oneGroup());

    expect(ids(next)).toBe(expected);
    expect(new Set(next)).toEqual(new Set(list));
  });

  it('puts a copy and a restored entry in their places', () => {
    expect(ids(duplicateItem(list, '1', 'copy', oneGroup()))).toBe('1 copy 2 3');
    expect(ids(insertItem(list, entry('back'), ['2'], oneGroup()))).toBe('1 2 back 3');
  });
});
