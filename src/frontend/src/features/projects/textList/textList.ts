// Changes of a list of texts as the server makes them. The list may hold several groups; the order counts only within a group.
// An entry that did not change stays the same object, so its row need not render again.

/** What the entries of every such list have */
export interface TextItem {
  id: string;
  text: string;
  description: string;
  version: string;
  /** The own module, only of entries that can have one */
  moduleId?: string | null;
  /** Changes only with the own module */
  moduleVersion?: string;
}

/** An entry as it is before the server gives it versions of its own: a copy, or one that an undo brings back */
export const withoutVersions = <Item extends TextItem>(item: Item): Item => ({
  ...item,
  version: '',
  ...(item.moduleVersion !== undefined && { moduleVersion: '' }),
});

/** How a list is divided into groups */
export interface Grouping<Item, Group> {
  of: (item: Item) => Group;
  /** The entry in another group. The same object when it is there already */
  into: (item: Item, group: Group) => Item;
}

/** For a list that is one group */
export const oneGroup = <Item>(): Grouping<Item, undefined> => ({ of: () => undefined, into: (item) => item });

type WithId = Pick<TextItem, 'id'>;

/** Adds entries after the last ones of their groups */
export const addItems = <Item>(items: readonly Item[], added: readonly Item[]): readonly Item[] => [...items, ...added];

export const editItem = <Item extends WithId>(items: readonly Item[], id: string, change: Partial<Item>): readonly Item[] =>
  items.map((item) => (item.id === id ? { ...item, ...change, id } : item));

export const removeItem = <Item extends WithId>(items: readonly Item[], id: string): readonly Item[] => items.filter((item) => item.id !== id);

/** The entries of the same group before one, the nearest first */
export function previousOf<Item extends WithId, Group>(items: readonly Item[], id: string, { of }: Grouping<Item, Group>): string[] {
  const index = items.findIndex((item) => item.id === id);
  return items
    .slice(0, Math.max(index, 0))
    .filter((item) => of(item) === of(items[index]))
    .map((item) => item.id)
    .reverse();
}

/** Puts an entry after the first of these that is in its group, else before all others of its group */
export function insertItem<Item extends WithId, Group>(
  items: readonly Item[],
  inserted: Item,
  previousIds: readonly string[],
  { of }: Grouping<Item, Group>,
): readonly Item[] {
  const group = of(inserted);
  const positions = new Map(items.map((item, index) => [item.id, of(item) === group ? index : undefined]));
  const after = previousIds.map((id) => positions.get(id)).find((index) => index !== undefined);
  const at = after === undefined ? 0 : after + 1;
  return [...items.slice(0, at), inserted, ...items.slice(at)];
}

/** Puts a copy directly after an entry. It has no version until it is stored, because its first change would conflict with the version of the original */
export function duplicateItem<Item extends TextItem, Group>(
  items: readonly Item[],
  id: string,
  copyId: string,
  grouping: Grouping<Item, Group>,
): readonly Item[] {
  const original = items.find((item) => item.id === id);
  return original ? insertItem(items, { ...withoutVersions(original), id: copyId }, [id], grouping) : items;
}

/** Moves an entry after the first of these that is in the group, else to its first place */
export function moveItem<Item extends WithId, Group>(
  items: readonly Item[],
  id: string,
  group: Group,
  afterIds: readonly string[],
  grouping: Grouping<Item, Group>,
): readonly Item[] {
  const moved = items.find((item) => item.id === id);
  return moved ? insertItem(removeItem(items, id), grouping.into(moved, group), afterIds, grouping) : items;
}
