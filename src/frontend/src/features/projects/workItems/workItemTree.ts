import type { WorkItem } from '../api';
import { modulesOfWorkItems, ownModulesBelow, ownModulesLostByMove } from '../variants/entryModules';

// Pure operations on a flat list of work items. Siblings follow each other in the order of the list; items of
// different parents may be mixed. An operation whose item or target is missing returns the list unchanged, because
// another member may have removed it. No item that follows a module keeps one of its own. Unchanged items keep their identity, so their rows need not render again.

/** A place in the tree: under an item, or on the top level of an area */
export interface WorkItemPlace {
  areaId: string;
  parentWorkItemId: string | null;
}

/** One visible row */
export interface WorkItemTreeRow {
  item: WorkItem;
  /** Counted from 1 */
  level: number;
  isBranch: boolean;
  collapsed: boolean;
  /** How many items a collapsed branch hides, on all levels */
  hiddenCount: number;
  /** How many levels there are below the item; 0 for a leaf */
  height: number;
  lastChildId: string | null;
}

/** An area's rows and the number of its items on all levels, hidden ones included */
export interface WorkItemAreaRows {
  rows: WorkItemTreeRow[];
  count: number;
  /** The last item on the top level */
  lastChildId: string | null;
}

const topLevelOf = (areaId: string) => `area:${areaId}`;
const groupOf = ({ areaId, parentWorkItemId }: WorkItemPlace) => parentWorkItemId ?? topLevelOf(areaId);

/** The items by parent; the top level of an area counts as one parent */
function groupByParent(items: readonly WorkItem[]): Map<string, WorkItem[]> {
  const groups = new Map<string, WorkItem[]>();
  for (const item of items) {
    const group = groups.get(groupOf(item));
    if (group) {
      group.push(item);
    } else {
      groups.set(groupOf(item), [item]);
    }
  }
  return groups;
}

const emptyArea: WorkItemAreaRows = { rows: [], count: 0, lastChildId: null };

/** The rows of every area with items, in display order, without the children of collapsed branches */
export function flattenWorkItems(items: readonly WorkItem[], collapsedIds: ReadonlySet<string>): Map<string, WorkItemAreaRows> {
  const groups = groupByParent(items);
  const areas = new Map<string, WorkItemAreaRows>();

  /** Adds the rows of an item's subtree; returns its size and height */
  const visit = (item: WorkItem, level: number, rows: WorkItemTreeRow[], hidden: boolean): { size: number; height: number } => {
    const children = groups.get(item.id) ?? [];
    const collapsed = children.length > 0 && collapsedIds.has(item.id);
    const row: WorkItemTreeRow = {
      item,
      level,
      isBranch: children.length > 0,
      collapsed,
      hiddenCount: 0,
      height: 0,
      lastChildId: children[children.length - 1]?.id ?? null,
    };
    if (!hidden) {
      rows.push(row);
    }
    let size = 1;
    for (const child of children) {
      const below = visit(child, level + 1, rows, hidden || collapsed);
      size += below.size;
      row.height = Math.max(row.height, below.height + 1);
    }
    row.hiddenCount = collapsed ? size - 1 : 0;
    return { size, height: row.height };
  };

  for (const areaId of new Set(items.map((item) => item.areaId))) {
    const top = groups.get(topLevelOf(areaId)) ?? [];
    const rows: WorkItemTreeRow[] = [];
    const count = top.reduce((total, item) => total + visit(item, 1, rows, false).size, 0);
    areas.set(areaId, { rows, count, lastChildId: top[top.length - 1]?.id ?? null });
  }

  return areas;
}

/** The rows of one area, also of one without items */
export const rowsOfArea = (areas: ReadonlyMap<string, WorkItemAreaRows>, areaId: string): WorkItemAreaRows => areas.get(areaId) ?? emptyArea;

/** Every item in the order of the section, with what it stands under. Names repeat, so a list elsewhere shows a place such as "Integrations › Payment gateway" */
export function placedWorkItems(items: readonly WorkItem[], areas: readonly { id: string; name: string }[]): { item: WorkItem; place: string }[] {
  const rowsByArea = flattenWorkItems(items, new Set());
  return areas.flatMap((area) => {
    const path = [area.name];
    return rowsOfArea(rowsByArea, area.id).rows.map(({ item, level }) => {
      path.length = level;
      const place = path.join(' › ');
      path.push(item.name);
      return { item, place };
    });
  });
}

/**
 * The leaf after an item among the visible rows of all areas, in display order. Branches and rows that `canEstimate` refuses are skipped.
 * `undefined` after the last one.
 */
export function nextLeaf(rows: readonly WorkItemTreeRow[], id: string, canEstimate: (id: string) => boolean): string | undefined {
  const index = rows.findIndex((row) => row.item.id === id);
  return index < 0 ? undefined : rows.slice(index + 1).find((row) => !row.isBranch && canEstimate(row.item.id))?.item.id;
}

/** An item and everything under it, parents before their children, siblings in order */
export function subtreeOf(items: readonly WorkItem[], id: string): WorkItem[] {
  const root = items.find((item) => item.id === id);
  if (!root) {
    return [];
  }
  const groups = groupByParent(items);
  const collect = (item: WorkItem): WorkItem[] => [item, ...(groups.get(item.id) ?? []).flatMap(collect)];
  return collect(root);
}

/** The ids of the items above an item, nearest first */
export function ancestorsOf(items: readonly WorkItem[], id: string): string[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ancestors: string[] = [];
  for (let parent = byId.get(id)?.parentWorkItemId; parent && !ancestors.includes(parent); parent = byId.get(parent)?.parentWorkItemId) {
    ancestors.push(parent);
  }
  return ancestors;
}

/** The siblings before an item, nearest first */
export function previousSiblingsOf(items: readonly WorkItem[], id: string): string[] {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    return [];
  }
  const siblings = items.filter((candidate) => groupOf(candidate) === groupOf(item)).map((candidate) => candidate.id);
  return siblings.slice(0, siblings.indexOf(id)).reverse();
}

/** Whether a place still exists; an area exists for this list as long as the caller says so */
const isPlaceMissing = (items: readonly WorkItem[], { areaId, parentWorkItemId }: WorkItemPlace) =>
  parentWorkItemId !== null && !items.some((item) => item.id === parentWorkItemId && item.areaId === areaId);

/** Adds an item after its last sibling */
export function addWorkItem(items: readonly WorkItem[], item: WorkItem): readonly WorkItem[] {
  return isPlaceMissing(items, item) ? items : [...items, item];
}

/** Changes the content or a version of an item */
export function editWorkItem(
  items: readonly WorkItem[],
  id: string,
  values: Partial<Pick<WorkItem, 'name' | 'description' | 'version' | 'estimate' | 'estimateVersion' | 'moduleId' | 'moduleVersion'>>,
): readonly WorkItem[] {
  return items.some((item) => item.id === id) ? items.map((item) => (item.id === id ? { ...item, ...values } : item)) : items;
}

export function removeWorkItem(items: readonly WorkItem[], id: string): readonly WorkItem[] {
  const removed = new Set(subtreeOf(items, id).map((item) => item.id));
  return removed.size > 0 ? items.filter((item) => !removed.has(item.id)) : items;
}

/** Puts new siblings after `afterId`, or first when it is `null` */
function insertAfter(items: readonly WorkItem[], added: readonly WorkItem[], afterId: string | null): WorkItem[] {
  const index = afterId === null ? 0 : items.findIndex((item) => item.id === afterId) + 1;
  return [...items.slice(0, index), ...added, ...items.slice(index)];
}

/** Items without their own modules */
const withoutModules = (items: readonly WorkItem[], lost: readonly WorkItem[]): readonly WorkItem[] =>
  lost.length === 0 ? items : items.map((item) => (lost.includes(item) ? { ...item, moduleId: null } : item));

/** Gives an item a module of its own, or none. What is below it follows, and loses its own modules. An item that follows another one stays as it is */
export function assignWorkItem(items: readonly WorkItem[], id: string, moduleId: string | null): readonly WorkItem[] {
  const item = items.find((candidate) => candidate.id === id);
  if (!item || item.moduleId === moduleId || modulesOfWorkItems(items).get(id)?.from) {
    return items;
  }
  return editWorkItem(moduleId === null ? items : withoutModules(items, ownModulesBelow(items, id)), id, { moduleId });
}

/** Brings back own modules, for the items that follow nothing and that nothing with a module is below */
export function restoreModules(items: readonly WorkItem[], former: readonly { id: string; moduleId: string | null }[]): readonly WorkItem[] {
  return former.reduce(
    (current, { id, moduleId }) => (moduleId !== null && ownModulesBelow(current, id).length > 0 ? current : assignWorkItem(current, id, moduleId)),
    items,
  );
}

/** Moves an item with its subtree, also into another area */
export function moveWorkItem(items: readonly WorkItem[], id: string, place: WorkItemPlace, afterId: string | null): readonly WorkItem[] {
  const subtree = new Set(subtreeOf(items, id).map((item) => item.id));
  const isTargetInside = place.parentWorkItemId !== null && subtree.has(place.parentWorkItemId);
  const isNeighborMissing = afterId !== null && (afterId === id || !items.some((item) => item.id === afterId && groupOf(item) === groupOf(place)));
  if (subtree.size === 0 || isTargetInside || isNeighborMissing || isPlaceMissing(items, place)) {
    return items;
  }

  const inArea = withoutModules(items, ownModulesLostByMove(items, id, place.parentWorkItemId)).map((item) => (subtree.has(item.id) && item.areaId !== place.areaId ? { ...item, areaId: place.areaId } : item));
  const moved = inArea.find((item) => item.id === id);
  return moved
    ? insertAfter(
        inArea.filter((item) => item !== moved),
        [{ ...moved, parentWorkItemId: place.parentWorkItemId }],
        afterId,
      )
    : items;
}

/** Copies an item with its subtree as its next sibling. `copyIds` names the copy of every item of the subtree */
export function duplicateWorkItem(items: readonly WorkItem[], id: string, copyIds: ReadonlyMap<string, string>): readonly WorkItem[] {
  const copyOf = (originalId: string) => copyIds.get(originalId) ?? `${originalId}-copy`;
  const copies = subtreeOf(items, id).map((item) => ({
    ...item,
    id: copyOf(item.id),
    // Known once the copy is stored; the original's versions would make its first change conflict
    version: '',
    estimateVersion: '',
    moduleVersion: '',
    parentWorkItemId: item.id === id || item.parentWorkItemId === null ? item.parentWorkItemId : copyOf(item.parentWorkItemId),
  }));
  return copies.length > 0 ? insertAfter(items, copies, id) : items;
}

/**
 * Puts a deleted subtree back: after the first of its former earlier siblings that is still there, else first.
 * Without its former parent, or when it would be too deep there, it goes to the end of the area's top level, as on the server.
 * `subtree` starts with its root.
 */
export function restoreWorkItem(
  items: readonly WorkItem[],
  subtree: readonly WorkItem[],
  previousSiblingIds: readonly string[],
  maxLevels: number,
): readonly WorkItem[] {
  const [root, ...below] = subtree;
  if (!root || items.some((item) => item.id === root.id)) {
    return items;
  }

  const height = flattenWorkItems([{ ...root, parentWorkItemId: null }, ...below], new Set()).get(root.areaId)?.rows[0]?.height ?? 0;
  const levelsAbove = root.parentWorkItemId === null ? 0 : ancestorsOf(items, root.parentWorkItemId).length + 1;
  if (isPlaceMissing(items, root) || levelsAbove + 1 + height > maxLevels) {
    return [...items, { ...root, parentWorkItemId: null }, ...below];
  }

  const siblings = new Set(items.filter((item) => groupOf(item) === groupOf(root)).map((item) => item.id));
  const follows = root.parentWorkItemId !== null && modulesOfWorkItems(items).has(root.parentWorkItemId);
  const restored = follows ? withoutModules(subtree, subtree) : subtree;
  return insertAfter(items, restored, previousSiblingIds.find((sibling) => siblings.has(sibling)) ?? null);
}
