import { describe, expect, it } from 'vitest';
import type { BoundaryType } from '../api';
import { boundaryTypes, textsOf } from './boundaryTypes';

describe('boundaryTypes', () => {
  it('has the groups in their order, with the wording of FR-011', () => {
    expect(boundaryTypes.map(({ heading, explanation }) => `${heading}: ${explanation}`)).toEqual([
      'Constraints: What we must respect, because it is given or the client asks for it.',
      'Assumptions: What we believe but nobody has confirmed. The estimate relies on it.',
      'Exclusions: What we will not do.',
    ]);
  });

  it('finds the texts of a type', () => {
    expect(textsOf('assumption').noun).toBe('assumption');
    expect(() => textsOf('risk' as BoundaryType)).toThrow('Unknown type of boundary: risk');
  });
});
