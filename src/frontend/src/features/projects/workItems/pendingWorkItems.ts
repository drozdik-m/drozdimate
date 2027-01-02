import type { DeletedWorkItems, WorkItem } from '../api';
import type { ChangeFailure, PendingDelete, PendingEdit, PendingOperation, RemoveOperation, RestoreOperation, RowStatus } from '../changes/pendingChange';
import { estimateOf, type EstimateTexts } from '../estimation/estimate';
import { maxWorkItemLevels } from '../limits';
import {
  addWorkItem,
  assignWorkItem,
  duplicateWorkItem,
  editWorkItem,
  moveWorkItem,
  removeWorkItem,
  restoreModules,
  restoreWorkItem,
  type WorkItemPlace,
} from './workItemTree';

// What the person sees is the stored list with the changes on their way applied to it. This file is that calculation.

/** What only the server gives an item made here */
const notStored = { description: '', version: '', estimate: null, estimateVersion: '', moduleId: null, moduleVersion: '' };

/** What a person can type for an item, each stored and refused on its own */
export type WorkItemField = 'name' | 'description' | 'estimate';

export interface AddOperation extends PendingOperation {
  kind: 'add';
  place: WorkItemPlace;
  name: string;
}

export interface RenameOperation extends PendingEdit<WorkItem> {
  kind: 'rename';
  name: string;
}

export interface DescribeOperation extends PendingEdit<WorkItem> {
  kind: 'describe';
  description: string;
}

export interface EstimateOperation extends PendingEdit<WorkItem> {
  kind: 'estimate';
  /** The numbers as typed. A failed change may hold incomplete ones, which are never sent */
  texts: EstimateTexts;
}

export interface MoveOperation extends PendingOperation {
  kind: 'move';
  place: WorkItemPlace;
  /** The siblings it goes after, nearest first; the first one that is there counts */
  afterKeys: readonly string[];
  /** It takes back an earlier move, which needs no message */
  isUndo?: boolean;
}

/** Gives an item a module of its own, or none. It is stored at once, and goes back when it is refused */
export interface AssignOperation extends PendingOperation {
  kind: 'assign';
  moduleId: string | null;
  /** The version of the own module the person saw; `undefined` for an item made here */
  baseVersion: string | undefined;
  /** The name of a module that was added for this item */
  addedModule?: string;
}

/** An own module to bring back, with the version that the change gave which removed it */
export interface FormerModule {
  key: string;
  moduleId: string;
  version: string;
}

/** Undoes what an assignment or a move did to own modules (018 research R-07) */
export interface RestoreModulesOperation extends PendingOperation {
  kind: 'restoreModules';
  /** The former module of the item itself */
  moduleId: string | null;
  version: string;
  below: readonly FormerModule[];
  /** The move back that has to be stored first. When it is refused, nothing is restored */
  afterMove?: string;
}

export interface DuplicateOperation extends PendingOperation {
  kind: 'duplicate';
  /** The key of the copy by the key of the original, for the whole subtree */
  copyKeys: ReadonlyMap<string, string>;
}

export type WorkItemOperation =
  | AddOperation
  | RenameOperation
  | DescribeOperation
  | EstimateOperation
  | MoveOperation
  | AssignOperation
  | RestoreModulesOperation
  | DuplicateOperation
  | RemoveOperation
  | RestoreOperation;

/** An operation that carries what the person typed, which is never dropped silently */
export type TypedOperation = AddOperation | RenameOperation | DescribeOperation | EstimateOperation;

export const isTyped = (operation: WorkItemOperation): operation is TypedOperation =>
  operation.kind === 'add' || operation.kind === 'rename' || operation.kind === 'describe' || operation.kind === 'estimate';

/** What a typed operation changes; a new item starts with its name */
export const fieldOf = ({ kind }: Pick<TypedOperation, 'kind'>): WorkItemField => (kind === 'describe' ? 'description' : kind === 'estimate' ? 'estimate' : 'name');

/** One delete of this visit that can be undone */
export interface DeletedEntry extends PendingDelete<TypedOperation, DeletedWorkItems> {
  place: WorkItemPlace;
  /** The deleted item and everything under it, by keys */
  subtree: readonly WorkItem[];
}

/** How a row stands apart from the stored items */
export interface WorkItemStatus extends RowStatus {
  isDuplicating: boolean;
  /** The failed change of the name, or the failed add */
  nameFailure?: ChangeFailure;
  descriptionFailure?: ChangeFailure;
  estimateFailure?: ChangeFailure;
  /** The numbers of the failed change. The list keeps the stored ones, which still count in the totals */
  typedEstimate?: EstimateTexts;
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
    case 'assign':
      return assignWorkItem(items, operation.key, operation.moduleId);
    case 'restoreModules':
      return restoreModules(items, [{ id: operation.key, moduleId: operation.moduleId }, ...operation.below.map(({ key, moduleId }) => ({ id: key, moduleId }))]);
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
    if ((kind === 'assign' || kind === 'restoreModules') && present.has(key)) {
      update(key, { isSaving: true });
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
