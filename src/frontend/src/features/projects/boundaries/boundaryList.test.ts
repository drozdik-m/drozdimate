import { describe, expect, it } from 'vitest';
import type { Boundary, BoundaryType } from '../api';
import { addBoundaries, changeBoundaryType, duplicateBoundary, editBoundary, insertBoundary, moveBoundary, previousOf, removeBoundary } from './boundaryList';

const boundary = (id: string, type: BoundaryType = 'constraint'): Boundary => ({ id, type, text: id, description: '', sourceDocumentId: null, version: 'v1' });

// The types are mixed on purpose: only the order within a type counts
const list = [boundary('c1'), boundary('a1', 'assumption'), boundary('c2'), boundary('a2', 'assumption'), boundary('c3')];

const shown = (boundaries: readonly Boundary[]) =>
  (['constraint', 'assumption', 'exclusion'] as const).map((type) =>
    boundaries
      .filter((item) => item.type === type)
      .map(({ id }) => id)
      .join(' '),
  );

describe('boundaryList', () => {
  it('adds after the last one of the type, in order', () => {
    expect(shown(addBoundaries(list, [boundary('c4'), boundary('c5')]))).toEqual(['c1 c2 c3 c4 c5', 'a1 a2', '']);
  });

  it('edits one boundary and keeps the other objects', () => {
    const next = editBoundary(list, 'a1', { text: 'New' });

    expect(next[1]).toEqual({ ...list[1], text: 'New' });
    expect(next.filter((item, index) => item === list[index])).toHaveLength(4);
  });

  it('removes one boundary', () => {
    expect(shown(removeBoundary(list, 'c2'))).toEqual(['c1 c3', 'a1 a2', '']);
  });

  it.each([
    ['c3', ['c2', 'c1']],
    ['a2', ['a1']],
    ['c1', []],
    ['unknown', []],
  ])('finds the ones of the same type before %s, nearest first', (id, previous) => {
    expect(previousOf(list, id)).toEqual(previous);
  });

  it.each<[string, BoundaryType, string[], string[]]>([
    ['c1', 'constraint', ['c2'], ['c2 c1 c3', 'a1 a2', '']],
    ['c3', 'constraint', [], ['c3 c1 c2', 'a1 a2', '']],
    ['a1', 'assumption', ['a2'], ['c1 c2 c3', 'a2 a1', '']],
    ['c2', 'assumption', ['a1'], ['c1 c3', 'a1 c2 a2', '']],
    ['c2', 'assumption', [], ['c1 c3', 'c2 a1 a2', '']],
    ['c2', 'exclusion', [], ['c1 c3', 'a1 a2', 'c2']],
    // The nearest neighbor is gone, or in another group now
    ['c2', 'assumption', ['gone', 'c1', 'a2'], ['c1 c3', 'a1 a2 c2', '']],
    ['unknown', 'assumption', [], ['c1 c2 c3', 'a1 a2', '']],
  ])('moves %s to %s after %j', (id, type, afterIds, expected) => {
    expect(shown(moveBoundary(list, id, type, afterIds))).toEqual(expected);
  });

  it.each<[string, BoundaryType, string[]]>([
    ['a1', 'constraint', ['c1 c2 c3 a1', 'a2', '']],
    ['a1', 'exclusion', ['c1 c2 c3', 'a2', 'a1']],
    ['a1', 'assumption', ['c1 c2 c3', 'a1 a2', '']],
  ])('puts %s last in %s', (id, type, expected) => {
    expect(shown(changeBoundaryType(list, id, type))).toEqual(expected);
  });

  it('keeps everything but the type when a boundary moves', () => {
    const described = [{ ...list[1], description: 'Why', sourceDocumentId: 'brief' }];

    expect(changeBoundaryType(described, 'a1', 'exclusion')).toEqual([{ ...described[0], type: 'exclusion' }]);
    expect(moveBoundary(described, 'a1', 'exclusion', [])).toEqual([{ ...described[0], type: 'exclusion' }]);
  });

  it.each([
    ['c1', ['c1 copy c2 c3', 'a1 a2', '']],
    ['c3', ['c1 c2 c3 copy', 'a1 a2', '']],
    ['a1', ['c1 c2 c3', 'a1 copy a2', '']],
    ['unknown', ['c1 c2 c3', 'a1 a2', '']],
  ])('puts a copy of %s after it', (id, expected) => {
    expect(shown(duplicateBoundary(list, id, 'copy'))).toEqual(expected);
  });

  it('copies everything but the version, and keeps the other objects', () => {
    const detailed = { ...boundary('c2'), description: 'Why', sourceDocumentId: 'brief' };
    const next = duplicateBoundary([list[0], detailed], 'c2', 'copy');

    expect(next).toEqual([list[0], detailed, { ...detailed, id: 'copy', version: '' }]);
    expect(next[1]).toBe(detailed);
  });

  it('puts a restored boundary back, else first in its group', () => {
    const restored = boundary('back');

    expect(shown(insertBoundary(list, restored, ['c2', 'c1']))[0]).toBe('c1 c2 back c3');
    expect(shown(insertBoundary(list, restored, ['gone', 'c1']))[0]).toBe('c1 back c2 c3');
    expect(shown(insertBoundary(list, restored, ['a1']))[0]).toBe('back c1 c2 c3');
  });
});
