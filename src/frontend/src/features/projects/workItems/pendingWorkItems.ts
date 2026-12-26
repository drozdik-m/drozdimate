import type { DeletedWorkItems, WorkItem } from '../api';
import { estimateOf, type EstimateTexts } from '../estimation/estimate';
import { maxWorkItemLevels } from '../limits';
import {
  addWorkItem,
  duplicateWorkItem,
  editWorkItem,
  moveWorkItem,
  removeWorkItem,
  restoreWorkItem,
  type WorkItemPlace,
} from './workItemTree';

// What the person sees is the stored list with the changes on their way applied to it. This file is that calculation.
//
// Every item on screen has a key. For an item from the server it is its id; an item made here gets its own key,
// which stays its key once stored, so its row keeps focus. An item restored by an undo keeps its key too, although
// its id changes. Operations and undo entries refer only to keys, so they need no rewriting when ids change.

/** What only the server gives an item made here */
const notStored = { description: '', version: '', estimate: null, estimateVersion: '' };

/** What a person can type for an item, each stored and refused on its own */
export type WorkItemField = 'name' | 'description' | 'estimate';

/** Why a change is not stored */
export interface ChangeFailure {
  /**
   * - `changed`: someone changed the item since the person saw it
   * - `missing`: the item, or the place for a new one, is gone
   * - `unknown`: no clear answer came, so the change may be stored
   * - `refused`: anything else; nothing was stored
   */
  reason: 'changed' | 'missing' | 'unknown' | 'refused';
  message: string;
}

interface OperationBase {
  /** Identifies the operation and is sent as its idempotency key */
  id: string;
  /** The item it changes */
  key: string;
  state: 'waiting' | 'sending' | 'failed';
  failure?: ChangeFailure;
  /** The request as it was sent first. While the outcome is unknown, it must be repeated unchanged */
  request?: unknown;
}

export interface AddOperation extends OperationBase {
  kind: 'add';
  place: WorkItemPlace;
  name: string;
}

interface EditOperation extends OperationBase {
  /** The version the content was edited from, of the estimate for an estimate; `undefined` for an item made here, which nobody else has seen */
  baseVersion: string | undefined;
  /** The item as last seen, in case someone else deletes it */
  lastSeen: WorkItem;
}

export interface RenameOperation extends EditOperation {
  kind: 'rename';
  name: string;
}

export interface DescribeOperation extends EditOperation {
  kind: 'describe';
  description: string;
}

export interface EstimateOperation extends EditOperation {
  kind: 'estimate';
  /** The numbers as typed. A failed change may hold incomplete ones, which are never sent */
  texts: EstimateTexts;
}

export interface MoveOperation extends OperationBase {
  kind: 'move';
  place: WorkItemPlace;
  /** The siblings it goes after, nearest first; the first one that is there counts */
  afterKeys: readonly string[];
}

export interface DuplicateOperation extends OperationBase {
  kind: 'duplicate';
  /** The key of the copy by the key of the original, for the whole subtree */
  copyKeys: ReadonlyMap<string, string>;
}

export interface RemoveOperation extends OperationBase {
  kind: 'remove';
}

export interface RestoreOperation extends OperationBase {
  kind: 'restore';
  /** The delete it undoes */
  deletedId: string;
}

export type WorkItemOperation =
  | AddOperation
  | RenameOperation
  | DescribeOperation
  | EstimateOperation
  | MoveOperation
  | DuplicateOperation
  | RemoveOperation
  | RestoreOperation;

/** An operation that carries what the person typed, which is never dropped silently */
export type TypedOperation = AddOperation | RenameOperation | DescribeOperation | EstimateOperation;

export const isTyped = (operation: WorkItemOperation): operation is TypedOperation =>
  operation.kind === 'add' || operation.kind === 'rename' || operation.kind === 'describe' || operation.kind === 'estimate';

/** What a typed operation changes; a new item starts with its name */
export const fieldOf = ({ kind }: TypedOperation): WorkItemField => (kind === 'describe' ? 'description' : kind === 'estimate' ? 'estimate' : 'name');

/** One delete of this visit that can be undone */
export interface DeletedEntry {
  id: string;
  /** The deleted item */
  key: string;
  /** Such as `"Login" and 7 items under it` */
  title: string;
  place: WorkItemPlace;
  /** The deleted item and everything under it, by keys */
  subtree: readonly WorkItem[];
  /** The siblings before it, nearest first, deleted ones included */
  previousKeys: readonly string[];
  /** The server's copy; `undefined` until the delete is answered */
  copy?: DeletedWorkItems;
  /**
   * - `ready`: can be undone, also while the delete itself is still being sent
   * - `restoring`: the undo is on its way
   * - `unresolved`: nobody knows whether the delete was stored; the item is shown until the list tells
   */
  state: 'ready' | 'restoring' | 'unresolved';
  /** The delete as it was sent, to repeat it when its outcome was unknown */
  removeRequest?: unknown;
  /** The undo, kept from a try with an unknown outcome so the next one repeats it */
  restore?: { id: string; request: unknown };
  /** Unsaved text of the deleted items, which comes back with them */
  typed: readonly TypedOperation[];
}

/** How a row stands apart from the stored items */
export interface WorkItemStatus {
  /** Made here and not stored yet: only its name can be edited */
  isNew: boolean;
  isSaving: boolean;
  isDuplicating: boolean;
  /** The failed change of the name, or the failed add */
  nameFailure?: ChangeFailure;
  descriptionFailure?: ChangeFailure;
  estimateFailure?: ChangeFailure;
  /** The numbers of the failed change. The list keeps the stored ones, which still count in the totals */
  typedEstimate?: EstimateTexts;
  /** The item is gone; the row only holds the text that could not be saved */
  isGone: boolean;
}

const stored: WorkItemStatus = { isNew: false, isSaving: false, isDuplicating: false, isGone: false };

export const statusOf = (statuses: ReadonlyMap<string, WorkItemStatus>, key: string): WorkItemStatus => statuses.get(key) ?? stored;

export interface PendingView {
  /** The items on screen; their ids are keys */
  items: readonly WorkItem[];
  /** Only rows that differ from a stored one */
  statuses: ReadonlyMap<string, WorkItemStatus>;
}

/** Applies one operation to the list, by keys */
function apply(items: readonly WorkItem[], operation: WorkItemOperation, deletes: readonly DeletedEntry[]): readonly WorkItem[] {
  switch (operation.kind) {
    case 'add':
      return addWorkItem(items, { id: operation.key, ...operation.place, name: operation.name, ...notStored });
    case 'rename':
      return editWorkItem(items, operation.key, { name: operation.name });
    case 'describe':
      return editWorkItem(items, operation.key, { description: operation.description });
    case 'estimate': {
      // Totals count what is stored or on its way, so a failed estimate only shows in the status of its row
      const estimate = operation.state === 'failed' ? undefined : estimateOf(operation.texts);
      return estimate === undefined ? items : editWorkItem(items, operation.key, { estimate });
    }
    case 'move': {
      const present = new Set(items.map((item) => item.id));
      const afterKey = operation.afterKeys.find((key) => present.has(key)) ?? null;
      return moveWorkItem(items, operation.key, operation.place, afterKey);
    }
    case 'duplicate':
      return duplicateWorkItem(items, operation.key, operation.copyKeys);
    case 'remove':
      return removeWorkItem(items, operation.key);
    case 'restore': {
      const entry = deletes.find((candidate) => candidate.id === operation.deletedId);
      return entry ? restoreWorkItem(items, entry.subtree, entry.previousKeys, maxWorkItemLevels) : items;
    }
  }
}

/** The stored items (by keys) with every operation applied, and the rows that hold unsaved text of items that are gone */
export function applyOperations(
  storedItems: readonly WorkItem[],
  operations: readonly WorkItemOperation[],
  deletes: readonly DeletedEntry[],
): PendingView {
  const items = operations.reduce((list, operation) => apply(list, operation, deletes), storedItems);
  const present = new Set(items.map((item) => item.id));
  const statuses = new Map<string, WorkItemStatus>();
  const gone = new Map<string, WorkItem>();
  const update = (key: string, change: Partial<WorkItemStatus>) => statuses.set(key, { ...statusOf(statuses, key), ...change });

  for (const operation of operations) {
    const { kind, key, state, failure } = operation;
    if (kind === 'duplicate') {
      update(key, { isDuplicating: true });
      operation.copyKeys.forEach((copyKey) => update(copyKey, { isNew: true, isSaving: true }));
      continue;
    }
    if (kind === 'restore') {
      deletes.find((entry) => entry.id === operation.deletedId)?.subtree.forEach((item) => update(item.id, { isNew: true, isSaving: true }));
      continue;
    }
    if (!isTyped(operation)) {
      continue;
    }

    if (!present.has(key)) {
      // Still on its way: the answer decides what happens to the text
      if (state !== 'failed') {
        continue;
      }
      const lastSeen =
        gone.get(key) ??
        (operation.kind === 'add'
          ? { id: key, areaId: operation.place.areaId, parentWorkItemId: null, name: operation.name, ...notStored }
          : { ...operation.lastSeen, id: key, parentWorkItemId: null });
      const [shown] = apply([lastSeen], operation.kind === 'add' ? { ...operation, kind: 'rename', baseVersion: '', lastSeen } : operation, deletes);
      gone.set(key, shown);
      update(key, { isGone: true });
    }

    if (state !== 'failed') {
      update(key, { isSaving: true });
    } else if (operation.kind === 'estimate') {
      update(key, { estimateFailure: failure, typedEstimate: operation.texts });
    } else {
      update(key, kind === 'describe' ? { descriptionFailure: failure } : { nameFailure: failure });
    }
    if (kind === 'add') {
      update(key, { isNew: true });
    }
  }

  return { items: gone.size > 0 ? [...items, ...gone.values()] : items, statuses };
}
