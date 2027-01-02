import { formatNumber } from '@/lib/numbers';
import type { WorkItem } from '../api';
import { withDeletedNeighbors } from '../changes/pendingChange';
import { joinNotes, lostModuleNote } from '../variants/assignMessages';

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

/** Adds the siblings that wait for their own undo to the earlier siblings of a new delete. `earlier` are the deletes that can still be undone, oldest first */
export function withDeletedSiblings(deleted: DeletedPlace, earlier: readonly DeletedPlace[]): string[] {
  const toPosition = ({ id, previousSiblingIds }: DeletedPlace) => ({ id, previousIds: previousSiblingIds });
  return withDeletedNeighbors(toPosition(deleted), earlier.filter((other) => areSiblings(other, deleted)).map(toPosition));
}

/** What is different about items that came back, `undefined` when all is as before */
export const restoredNote = ({ atTopLevel, moduleRemoved }: { atTopLevel: boolean; moduleRemoved: boolean }): string | undefined =>
  joinNotes(atTopLevel && 'Its former parent is gone or too deep, so it is now at the end of the top level of its area.', moduleRemoved && lostModuleNote);

/** How a message names a delete, such as `“Login” and 7 items under it` */
export function describeDeleted(subtree: readonly WorkItem[]): string {
  const below = subtree.length - 1;
  const name = `“${subtree[0]?.name ?? ''}”`;
  if (below <= 0) {
    return name;
  }
  return `${name} and ${formatNumber(below)} ${below === 1 ? 'item' : 'items'} under it`;
}
