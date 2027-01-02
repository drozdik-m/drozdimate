import { describe, expect, it } from 'vitest';
import type { components } from '@/lib/api/schema';
import { toProject, toWorkItems } from './types';

const model: components['schemas']['ProjectWorkItemModel'] = {
  id: 'login',
  areaId: 'design',
  parentWorkItemId: null,
  position: 1,
  name: 'Login',
  description: 'Form',
  isBranch: false,
  version: 'v1',
  estimate: { optimistic: '1', mostLikely: '2.5', pessimistic: 6 },
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
};

describe('toProject', () => {
  it('keeps every field and turns the settings and the warranty into numbers', () => {
    expect(
      toProject({
        id: 'shop',
        name: 'Shop',
        version: 'v1',
        estimation: { correlation: '0.2', spreadDivisor: '6', rangeConfidence: '80', version: 's1' },
        warranty: '20',
        warrantyVersion: 'w1',
      }),
    ).toEqual({
      id: 'shop',
      name: 'Shop',
      version: 'v1',
      estimation: { correlation: 0.2, spreadDivisor: 6, rangeConfidence: 80, version: 's1' },
      warranty: { percent: 20, version: 'w1' },
    });
  });
});

describe('toWorkItems', () => {
  it('keeps every field but the place among the siblings and whether it is a branch, which the list tells', () => {
    expect(toWorkItems([model])).toEqual([
      {
        id: 'login',
        areaId: 'design',
        parentWorkItemId: null,
        name: 'Login',
        description: 'Form',
        version: 'v1',
        estimate: { optimistic: 1, mostLikely: 2.5, pessimistic: 6 },
        estimateVersion: 'e1',
        moduleId: null,
        moduleVersion: 'm1',
      },
    ]);
  });

  it('keeps "not estimated" apart from an estimate of 0', () => {
    const zero = { ...model, id: 'zero', position: 2, estimate: { optimistic: 0, mostLikely: 0, pessimistic: 0 } };

    expect(toWorkItems([zero, { ...model, estimate: null }]).map(({ id, estimate }) => [id, estimate])).toEqual([
      ['login', null],
      ['zero', { optimistic: 0, mostLikely: 0, pessimistic: 0 }],
    ]);
  });
});
