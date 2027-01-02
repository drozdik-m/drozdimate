import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chosenOf, readChoice, storeChoice } from './chosenVariant';

const empty = { id: 'empty', moduleIds: [] };
const basic = { id: 'basic', moduleIds: ['m1'] };
const full = { id: 'full', moduleIds: ['m1', 'm2'] };

describe('the chosen variant', () => {
  it('is the first one that has a module while nothing is chosen, else all work', () => {
    expect(chosenOf(undefined, [])).toBeNull();
    expect(chosenOf(undefined, [empty])).toBeNull();
    expect(chosenOf(undefined, [empty, basic, full])).toBe(basic);
  });

  it('is the one a person chose, also one without a module', () => {
    expect(chosenOf('full', [empty, basic, full])).toBe(full);
    expect(chosenOf('empty', [empty, basic, full])).toBe(empty);
  });

  it('is all work when a person chose that', () => {
    expect(chosenOf(null, [basic, full])).toBeNull();
  });

  it('is as without a choice when the chosen one no longer exists', () => {
    expect(chosenOf('deleted', [empty, basic])).toBe(basic);
    expect(chosenOf('deleted', [empty])).toBeNull();
  });
});

describe('the memory of this device', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('keeps one choice for each project', () => {
    storeChoice('p1', 'basic');
    storeChoice('p2', null);

    expect(window.localStorage.getItem('drozdimate.variant.p1')).toBe('basic');
    expect([readChoice('p1'), readChoice('p2'), readChoice('p3')]).toEqual(['basic', null, undefined]);
  });

  it('does without when the storage is blocked', () => {
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);

    expect(readChoice('p1')).toBeUndefined();
    expect(() => storeChoice('p1', 'basic')).not.toThrow();
  });
});
