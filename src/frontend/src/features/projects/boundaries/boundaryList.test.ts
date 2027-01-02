import { describe, expect, it } from 'vitest';
import type { Boundary, BoundaryType } from '../api';
import { moveItem } from '../textList/textList';
import { byType, changeBoundaryType } from './boundaryList';

const boundary = (id: string, type: BoundaryType = 'constraint'): Boundary => ({ id, type, text: id, description: '', sourceDocumentId: null, version: 'v1', moduleId: null, moduleVersion: 'm1' });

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
    expect(moveItem(described, 'a1', 'exclusion', [], byType)).toEqual([{ ...described[0], type: 'exclusion' }]);
  });
});
