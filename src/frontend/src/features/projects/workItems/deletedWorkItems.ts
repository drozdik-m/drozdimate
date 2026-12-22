import type { WorkItem } from '../api';

/** What the order of siblings needs to know about an item that was deleted and can still be undone */
export interface DeletedPlace {
  /** The deleted item itself */
  id: string;
  areaId: string;
  parentWorkItemId: string | null;
  /** The siblings before it when it was deleted, nearest first, deleted ones included */
  previousSiblingIds: readonly string[];
}

/** Whether two items were deleted from under the same parent */
const areSiblings = (a: DeletedPlace, b: DeletedPlace) => a.areaId === b.areaId && a.parentWorkItemId === b.parentWorkItemId;

/**
 * Adds the siblings that wait for their own undo to the earlier siblings of a new delete, each where it was.
 * The server knows only the siblings that still exist, so without this the original order would be lost
 * when neighbors are undone in another order than they were deleted.
 * `earlier` are the deletes that can still be undone, oldest first.
 */
export function withDeletedSiblings(deleted: DeletedPlace, earlier: readonly DeletedPlace[]): string[] {
  const siblingIds = [...deleted.previousSiblingIds];

  for (const other of earlier) {
    // It stood after this item when it was deleted
    const isAfter = other.previousSiblingIds.includes(deleted.id);
    if (!areSiblings(other, deleted) || isAfter || siblingIds.includes(other.id) || other.id === deleted.id) {
      continue;
    }
    const neighbor = other.previousSiblingIds.find((id) => siblingIds.includes(id));
    siblingIds.splice(neighbor === undefined ? siblingIds.length : siblingIds.indexOf(neighbor), 0, other.id);
  }

  return siblingIds;
}

/** How a message names a delete, such as `"Login" and 7 items under it` */
export function describeDeleted(subtree: readonly WorkItem[]): string {
  const below = subtree.length - 1;
  const name = `"${subtree[0]?.name ?? ''}"`;
  if (below <= 0) {
    return name;
  }
  return `${name} and ${below} ${below === 1 ? 'item' : 'items'} under it`;
}
