import { describe, expect, it } from 'vitest';
import type { WorkItem } from '../api';
import { describeDeleted, withDeletedSiblings, type DeletedPlace } from './deletedWorkItems';
import { previousSiblingsOf, removeWorkItem, restoreWorkItem, subtreeOf } from './workItemTree';

const item = (id: string, parentWorkItemId: string | null = null): WorkItem => ({
  id,
  areaId: 'area',
  parentWorkItemId,
  name: id,
  description: '',
  version: 'v1',
  estimate: null,
  estimateVersion: 'e1',
});

const names = ['a', 'b', 'c', 'd'];

/** Every order of the given names */
const orders = (values: string[]): string[][] =>
  values.length <= 1 ? [values] : values.flatMap((value) => orders(values.filter((other) => other !== value)).map((rest) => [value, ...rest]));

describe('withDeletedSiblings', () => {
  it('restores the original order for every order of deletes and undos', () => {
    for (const deletes of orders(['a', 'b', 'c'])) {
      for (const undos of orders(['a', 'b', 'c'])) {
        let items: readonly WorkItem[] = names.map((name) => item(name));
        const entries: DeletedPlace[] = [];
        for (const id of deletes) {
          // The server lists only the siblings that still exist
          const place = { id, areaId: 'area', parentWorkItemId: null, previousSiblingIds: previousSiblingsOf(items, id) };
          entries.push({ ...place, previousSiblingIds: withDeletedSiblings(place, entries) });
          items = removeWorkItem(items, id);
        }
        for (const id of undos) {
          const entry = entries.find((candidate) => candidate.id === id);
          items = restoreWorkItem(items, [item(id)], entry?.previousSiblingIds ?? [], 8);
        }

        expect(items.map(({ id }) => id), `deleted ${deletes.join()}, undone ${undos.join()}`).toEqual(names);
      }
    }
  });

  it('ignores deletes under another parent', () => {
    const other: DeletedPlace = { id: 'x', areaId: 'area', parentWorkItemId: 'a', previousSiblingIds: [] };

    expect(withDeletedSiblings({ id: 'b', areaId: 'area', parentWorkItemId: null, previousSiblingIds: ['a'] }, [other])).toEqual(['a']);
  });
});

describe('describeDeleted', () => {
  it('names the item and counts what is under it', () => {
    const items = [item('Login'), item('Form', 'Login'), item('Fields', 'Form')];

    expect(describeDeleted(subtreeOf(items, 'Fields'))).toBe('"Fields"');
    expect(describeDeleted(subtreeOf(items, 'Form'))).toBe('"Form" and 1 item under it');
    expect(describeDeleted(subtreeOf(items, 'Login'))).toBe('"Login" and 2 items under it');
  });
});
