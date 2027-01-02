import { describe, expect, it } from 'vitest';
import { moduleOfBoundary, moduleOfRisk, modulesOfWorkItems, ownModulesBelow, ownModulesLostByMove, type PlacedItem } from './entryModules';

/** Items such as `[['A', null, 'M1'], ['A1', 'A']]`: id, parent and own module */
const itemsOf = (rows: readonly (readonly [id: string, parent: string | null, moduleId?: string])[]): PlacedItem[] =>
  rows.map(([id, parentWorkItemId, moduleId = null]) => ({ id, parentWorkItemId, moduleId }));

/** What each item has, such as `A: M1` and `A1: M1 from A` */
const shown = (items: readonly PlacedItem[]) => [...modulesOfWorkItems(items)].map(([id, { moduleId, from }]) => `${id}: ${moduleId}${from ? ` from ${from}` : ''}`);

const idsOf = (items: readonly PlacedItem[]) => items.map(({ id }) => id);

/** The project of FR-033 */
const userAccounts = itemsOf([
  ['User accounts', null],
  ['Database tables', 'User accounts'],
  ['Login page', 'User accounts', 'Sign-in'],
  ['Logout', 'User accounts', 'Sign-in'],
  ['Profile picture', 'User accounts', 'Profile picture'],
  ['Single sign-on', 'User accounts', 'Single sign-on'],
  ['Upload and crop', 'Profile picture'],
  ['Image storage', 'Profile picture'],
]);

describe('modulesOfWorkItems', () => {
  it('finds the own and the followed modules of the example project', () => {
    expect(shown(userAccounts)).toEqual([
      'Login page: Sign-in',
      'Logout: Sign-in',
      'Profile picture: Profile picture',
      'Single sign-on: Single sign-on',
      'Upload and crop: Profile picture from Profile picture',
      'Image storage: Profile picture from Profile picture',
    ]);
  });

  it('names the item with the own module on every level below, whatever the order of the list', () => {
    const items = itemsOf([['A1a', 'A1'], ['A1', 'A'], ['B', null], ['A', null, 'M1']]);

    expect(shown(items).sort()).toEqual(['A1: M1 from A', 'A1a: M1 from A', 'A: M1']);
  });

  it('survives an item whose parent is missing and a circle', () => {
    expect(shown(itemsOf([['A', 'gone'], ['B', 'gone', 'M1'], ['C', 'D'], ['D', 'C']]))).toEqual(['B: M1']);
  });
});

describe('moduleOfRisk', () => {
  const ofWorkItems = modulesOfWorkItems(userAccounts);

  it.each([
    ['no module and no link', null, null, undefined],
    ['its own module', 'Sign-in', null, { moduleId: 'Sign-in', from: null }],
    ['the module of its work item, not its own', 'Sign-in', 'Single sign-on', { moduleId: 'Single sign-on', from: 'Single sign-on' }],
    ['the module its work item follows, from where that comes', null, 'Image storage', { moduleId: 'Profile picture', from: 'Profile picture' }],
    ['its own module while its work item has none', 'Sign-in', 'Database tables', { moduleId: 'Sign-in', from: null }],
    ['its own module while its work item is not known', 'Sign-in', 'gone', { moduleId: 'Sign-in', from: null }],
  ])('has %s', (_, moduleId, workItemId, expected) => {
    expect(moduleOfRisk({ moduleId, workItemId }, ofWorkItems)).toEqual(expected);
  });
});

it('gives a boundary only its own module', () => {
  expect(moduleOfBoundary({ moduleId: 'Sign-in' })).toEqual({ moduleId: 'Sign-in', from: null });
  expect(moduleOfBoundary({ moduleId: null })).toBeUndefined();
});

describe('own modules that are removed', () => {
  const tree = itemsOf([['A', null], ['A1', 'A'], ['A1a', 'A1', 'M1'], ['A1b', 'A1'], ['A2', 'A', 'M2'], ['B', null, 'M2'], ['B1', 'B'], ['C', null]]);

  it.each([
    ['A', ['A1a', 'A2']],
    ['A1', ['A1a']],
    ['A1a', []],
    ['B', []],
  ])('are those below %s when it gets a module', (id, expected) => {
    expect(idsOf(ownModulesBelow(tree, id))).toEqual(expected);
  });

  it.each([
    ['a branch below an item with a module', 'A', 'B', ['A1a', 'A2']],
    ['a leaf below an item that follows one', 'A2', 'B1', ['A2']],
    ['an item below one without a module', 'A2', 'C', []],
    ['an item to the top level', 'A2', null, []],
    ['an item without modules', 'C', 'B', []],
  ])('are, for a move of %s, those that would follow then', (_, id, parentId, expected) => {
    expect(idsOf(ownModulesLostByMove(tree, id, parentId))).toEqual(expected);
  });
});
