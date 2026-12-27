// What the changes on their way have in common, whatever they change.
//
// Every row on screen has a key. For one from the server it is its id; one made here gets its own key,
// which stays its key once stored, so its row keeps focus. A row restored by an undo keeps its key too, although
// its id changes. Changes and undo entries refer only to keys, so they need no rewriting when ids change.

/** Why a change is not stored */
export interface ChangeFailure {
  /**
   * - `changed`: someone changed the content since the person saw it
   * - `missing`: what it belongs to, or the place for something new, is gone
   * - `unknown`: no clear answer came, so the change may be stored
   * - `refused`: anything else; nothing was stored
   */
  reason: 'changed' | 'missing' | 'unknown' | 'refused';
  message: string;
}

export interface PendingOperation {
  kind: string;
  /** Identifies the operation and is sent as its idempotency key */
  id: string;
  /** The row it changes */
  key: string;
  state: 'waiting' | 'sending' | 'failed';
  failure?: ChangeFailure;
  /** The request as it was sent first. While the outcome is unknown, it must be repeated unchanged */
  request?: unknown;
}

/** A change of content that exists already */
export interface PendingEdit<Item> extends PendingOperation {
  /** The version the content was edited from; `undefined` for something made here, which nobody else has seen */
  baseVersion: string | undefined;
  /** The row as last seen, in case someone else deletes it */
  lastSeen: Item;
}

export interface RemoveOperation extends PendingOperation {
  kind: 'remove';
}

export interface RestoreOperation extends PendingOperation {
  kind: 'restore';
  /** The delete it undoes */
  deletedId: string;
}

/** One delete of this visit that can be undone */
export interface PendingDelete<Typed extends PendingOperation = PendingOperation, Copy = unknown> {
  id: string;
  /** The deleted row */
  key: string;
  /** How messages name it, such as `"Login" and 7 items under it` */
  title: string;
  /** The rows before it, nearest first, deleted ones included */
  previousKeys: readonly string[];
  /** The server's copy; `undefined` until the delete is answered */
  copy?: Copy;
  /**
   * - `ready`: can be undone, also while the delete itself is still being sent
   * - `restoring`: the undo is on its way
   * - `unresolved`: nobody knows whether the delete was stored; the row is shown until the list tells
   */
  state: 'ready' | 'restoring' | 'unresolved';
  /** The delete as it was sent, to repeat it when its outcome was unknown */
  removeRequest?: unknown;
  /** The undo, kept from a try with an unknown outcome so the next one repeats it */
  restore?: { id: string; request: unknown };
  /** Unsaved text of the deleted rows, which comes back with them */
  typed: readonly Typed[];
}

/** How a row stands apart from the stored ones */
export interface RowStatus {
  /** Made here and not stored yet */
  isNew: boolean;
  isSaving: boolean;
  /** It is gone; the row only holds the text that could not be saved */
  isGone: boolean;
}

/** What the order of rows needs to know about one that was deleted and can still be undone */
export interface DeletedPosition {
  /** The deleted row itself */
  id: string;
  /** The rows before it when it was deleted, nearest first, deleted ones included */
  previousIds: readonly string[];
}

/**
 * Adds the rows that wait for their own undo to the rows before a new delete, each where it was.
 * The server knows only the rows that still exist, so without this the original order would be lost
 * when neighbors are undone in another order than they were deleted.
 * `earlier` are the deletes from the same place that can still be undone, oldest first.
 */
export function withDeletedNeighbors(deleted: DeletedPosition, earlier: readonly DeletedPosition[]): string[] {
  const previousIds = [...deleted.previousIds];

  for (const other of earlier) {
    // It stood after this row when it was deleted
    const isAfter = other.previousIds.includes(deleted.id);
    if (isAfter || previousIds.includes(other.id) || other.id === deleted.id) {
      continue;
    }
    const neighbor = other.previousIds.find((id) => previousIds.includes(id));
    previousIds.splice(neighbor === undefined ? previousIds.length : previousIds.indexOf(neighbor), 0, other.id);
  }

  return previousIds;
}
