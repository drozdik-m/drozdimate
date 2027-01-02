import { describe, expect, it } from 'vitest';
import type { WorkItem } from '../api';
import { boundary, item, risk } from './variantSamples';
import { contentOf } from './variantContent';
import type { ProjectLists } from './variantNumbers';

const lists = (workItems: readonly WorkItem[], rest: Partial<ProjectLists> = {}): ProjectLists => ({ workItems, risks: [], boundaries: [], ...rest });
const ids = (entries: readonly { id: string }[]) => entries.map(({ id }) => id);

describe('contentOf', () => {
  const workItems = [
    item('Accounts', null, null),
    item('Tables', 'Accounts', [1, 1, 1]),
    item('Login', 'Accounts', [1, 1, 1], 'M1'),
    item('Picture', 'Accounts', [9, 9, 9], 'M2'),
    item('Upload', 'Picture', [1, 1, 1]),
    item('Crop', 'Upload', null),
    item('Alone', null, [1, 1, 1], 'M2'),
  ];

  it('is everything for all work, and the same object', () => {
    const all = lists(workItems);
    expect(contentOf(undefined, all)).toBe(all);
  });

  it('has leaves without a module or with one of the variant, and the branches above them', () => {
    expect(ids(contentOf([], lists(workItems)).workItems)).toEqual(['Accounts', 'Tables']);
    expect(ids(contentOf(['M1'], lists(workItems)).workItems)).toEqual(['Accounts', 'Tables', 'Login']);
    expect(ids(contentOf(['M1', 'M2'], lists(workItems)).workItems)).toEqual(ids(workItems));
  });

  it('leaves out a branch whose leaves are all outside, so its kept estimate cannot count', () => {
    const { workItems: inside } = contentOf(['M1'], lists(workItems));
    expect(ids(inside)).not.toContain('Picture');
    expect(ids(contentOf([], lists([item('Branch', null, [5, 5, 5]), item('Leaf', 'Branch', [1, 1, 1], 'M1')])).workItems)).toEqual([]);
  });

  it('has a risk by the module it follows, else by its own', () => {
    const risks = [
      risk('none'),
      risk('own', { moduleId: 'M2' }),
      risk('follows', { workItemId: 'Login' }),
      risk('follows, its own does not count', { workItemId: 'Login', moduleId: 'M2' }),
      risk('linked to work without a module', { workItemId: 'Tables', moduleId: 'M2' }),
      // The branch has items of different modules, so there is none to follow
      risk('linked to a mixed branch', { workItemId: 'Accounts' }),
      risk('linked to a mixed branch, own', { workItemId: 'Accounts', moduleId: 'M2' }),
    ];

    expect(ids(contentOf(['M1'], lists(workItems, { risks })).risks)).toEqual(['none', 'follows', 'follows, its own does not count', 'linked to a mixed branch']);
    expect(ids(contentOf(['M2'], lists(workItems, { risks })).risks)).toEqual([
      'none',
      'own',
      'linked to work without a module',
      'linked to a mixed branch',
      'linked to a mixed branch, own',
    ]);
  });

  it('keeps a risk that is linked to a branch outside of the variant and has no module to follow', () => {
    const outside = [item('Branch', null, null), item('Leaf', 'Branch', [1, 1, 1], 'M1')];
    const content = contentOf([], lists(outside, { risks: [risk('linked', { workItemId: 'Branch' })] }));

    expect(content.workItems).toEqual([]);
    expect(ids(content.risks)).toEqual(['linked']);
  });

  it('has boundaries without a module or with one of the variant', () => {
    const boundaries = [boundary('none', null), boundary('M1', 'M1'), boundary('M2', 'M2')];
    expect(ids(contentOf(['M1'], lists([], { boundaries })).boundaries)).toEqual(['none', 'M1']);
  });
});
