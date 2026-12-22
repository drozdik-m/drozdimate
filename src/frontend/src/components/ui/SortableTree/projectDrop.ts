// Where a dragged item may land in a tree shown as a flat list. Pure functions, so every rule has a unit test.

/** One visible row, in display order. Depths count from 1 */
export interface SortableTreeRow {
  id: string;
  /** The name in announcements, on the handle and on the card that follows the pointer */
  label: string;
  depth: number;
  hasChildren: boolean;
  /** Its children are hidden; an item moved into it goes after `lastChildId` */
  collapsed?: boolean;
  /** The last direct child, needed while the row is collapsed */
  lastChildId?: string | null;
  /** How many levels there are below the item, hidden ones included; 0 for a leaf */
  height: number;
  /** The item cannot be moved; others can still be dropped around it */
  disabled?: boolean;
  /** Nothing can be dropped under the item, such as one that is not stored yet */
  childless?: boolean;
}

/** A heading with its rows. A collapsed group takes an item at the end of its top level */
export interface SortableTreeGroup {
  id: string;
  label: string;
  collapsed?: boolean;
  /** The last top-level item, needed while the group is collapsed */
  lastChildId?: string | null;
  /** The visible rows; empty while the group is collapsed */
  rows: readonly SortableTreeRow[];
}

/** A gap between two rows, or a whole collapsed group, with the depths allowed there */
export interface DropPlace {
  groupId: string;
  /** The gap in the group's rows without the dragged item and its subtree: 0 is before the first one */
  index: number;
  minDepth: number;
  maxDepth: number;
}

/** What a drop at a place and depth means for the tree */
export interface DropTarget {
  groupId: string;
  /** `null` for the top level of the group */
  parentId: string | null;
  /** The sibling the item lands after; `null` for the first place */
  afterId: string | null;
  depth: number;
  index: number;
  /** Counted from 1 among the siblings; `undefined` inside a collapsed parent, where the item goes to the end */
  position?: number;
}

/** The ids of the visible rows below a row in its subtree */
export function visibleSubtree(rows: readonly SortableTreeRow[], id: string): string[] {
  const start = rows.findIndex((row) => row.id === id);
  if (start < 0) {
    return [];
  }
  const ids: string[] = [];
  for (let index = start + 1; index < rows.length && rows[index].depth > rows[start].depth; index++) {
    ids.push(rows[index].id);
  }
  return ids;
}

/** The group without the dragged item and its subtree, which are never a target */
export function withoutDragged(group: SortableTreeGroup, draggedId: string): SortableTreeGroup {
  const removed = new Set([draggedId, ...visibleSubtree(group.rows, draggedId)]);
  return { ...group, rows: group.rows.filter((row) => !removed.has(row.id)) };
}

/**
 * Every place the dragged item may go, in display order.
 * The depths run from that of the row below (1 when none follows) to one more than that of the row above,
 * and the dragged subtree must fit above `maxDepth`. A place without a possible depth is left out.
 * `groups` must not contain the dragged item; see `withoutDragged`.
 */
export function dropPlaces(groups: readonly SortableTreeGroup[], height: number, maxDepth: number): DropPlace[] {
  const deepest = maxDepth - height;
  const places: DropPlace[] = [];

  for (const { id: groupId, collapsed, rows } of groups) {
    if (collapsed) {
      if (deepest >= 1) {
        places.push({ groupId, index: 0, minDepth: 1, maxDepth: 1 });
      }
      continue;
    }
    for (let index = 0; index <= rows.length; index++) {
      const lowest = index < rows.length ? rows[index].depth : 1;
      const above = index > 0 ? rows[index - 1] : undefined;
      const highest = Math.min(above ? above.depth + (above.childless ? 0 : 1) : 1, deepest);
      if (lowest <= highest) {
        places.push({ groupId, index, minDepth: lowest, maxDepth: highest });
      }
    }
  }

  return places;
}

/** The target for a depth at a place; a depth outside the allowed range becomes the nearest allowed one */
export function dropTarget(groups: readonly SortableTreeGroup[], place: DropPlace, wantedDepth: number): DropTarget {
  const depth = Math.min(Math.max(wantedDepth, place.minDepth), place.maxDepth);
  const { groupId, index } = place;
  const group = groups.find((candidate) => candidate.id === groupId);
  const base = { groupId, depth, index };

  if (!group || group.collapsed) {
    return { ...base, parentId: null, afterId: group?.lastChildId ?? null };
  }

  const above = index > 0 ? group.rows[index - 1] : undefined;
  if (above?.collapsed && above.depth === depth - 1) {
    return { ...base, parentId: above.id, afterId: above.lastChildId ?? null };
  }

  let afterId: string | null = null;
  let parentId: string | null = null;
  let position = 1;
  for (let at = index - 1; at >= 0; at--) {
    const row = group.rows[at];
    if (row.depth < depth) {
      parentId = row.id;
      break;
    }
    if (row.depth === depth) {
      afterId ??= row.id;
      position++;
    }
  }
  return { ...base, parentId, afterId, position };
}

/** Whether two targets put the item in the same place of the tree */
export function isSameTarget(a: DropTarget, b: DropTarget): boolean {
  return a.groupId === b.groupId && a.parentId === b.parentId && a.afterId === b.afterId;
}
