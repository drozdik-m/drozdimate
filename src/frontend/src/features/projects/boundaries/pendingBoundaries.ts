import type { Boundary, BoundaryType, DeletedBoundary } from '../api';
import type { ChangeFailure, PendingDelete, PendingEdit, PendingOperation, RemoveOperation, RestoreOperation, RowStatus } from '../changes/pendingChange';
import { addBoundaries, changeBoundaryType, duplicateBoundary, editBoundary, insertBoundary, moveBoundary, removeBoundary } from './boundaryList';
import type { BoundaryField } from './boundaryMessages';

// What the person sees is the stored list with the changes on their way applied to it. This file is that calculation.

export interface AddOperation extends PendingOperation {
  kind: 'add';
  type: BoundaryType;
  /** One per typed text or pasted line. `key` of the operation is that of the first one */
  rows: readonly { key: string; text: string }[];
}

export interface TextOperation extends PendingEdit<Boundary> {
  kind: 'text';
  text: string;
}

export interface DescribeOperation extends PendingEdit<Boundary> {
  kind: 'describe';
  description: string;
}

export interface SourceOperation extends PendingOperation {
  kind: 'source';
  sourceDocumentId: string | null;
  /** The version the choice was made from; `undefined` for a boundary made here */
  baseVersion: string | undefined;
}

/** A drag, to a place next to a neighbor */
export interface MoveOperation extends PendingOperation {
  kind: 'move';
  type: BoundaryType;
  /** The boundaries it goes after, nearest first; the first one that is there counts */
  afterKeys: readonly string[];
}

/** A move from the menu, to the end of another group */
export interface ChangeTypeOperation extends PendingOperation {
  kind: 'type';
  type: BoundaryType;
}

/** A copy directly after the boundary of `key` */
export interface DuplicateOperation extends PendingOperation {
  kind: 'duplicate';
  copyKey: string;
}

export type BoundaryOperation =
  | AddOperation
  | TextOperation
  | DescribeOperation
  | SourceOperation
  | MoveOperation
  | ChangeTypeOperation
  | DuplicateOperation
  | RemoveOperation
  | RestoreOperation;

/** An operation that carries what the person typed, which is never dropped silently */
export type TypedOperation = AddOperation | TextOperation | DescribeOperation;

export const isTyped = (operation: BoundaryOperation): operation is TypedOperation =>
  operation.kind === 'add' || operation.kind === 'text' || operation.kind === 'describe';

/** What a typed operation changes; a new boundary starts with its text */
export const fieldOf = ({ kind }: Pick<TypedOperation, 'kind'>): BoundaryField => (kind === 'describe' ? 'description' : 'text');

/** The rows an operation concerns */
export function keysOf(operation: BoundaryOperation): readonly string[] {
  switch (operation.kind) {
    case 'add':
      return operation.rows.map(({ key }) => key);
    case 'duplicate':
      return [operation.key, operation.copyKey];
    default:
      return [operation.key];
  }
}

/** One delete of this visit that can be undone */
export interface DeletedEntry extends PendingDelete<TypedOperation, DeletedBoundary> {
  /** As it was deleted; its id is its key */
  boundary: Boundary;
}

/** How a row stands apart from the stored boundaries */
export interface BoundaryStatus extends RowStatus {
  /** The failed change of the text, or the failed add */
  textFailure?: ChangeFailure;
  descriptionFailure?: ChangeFailure;
  /** A copy of it is being made */
  isDuplicating?: boolean;
  /**
   * For a pasted list whose outcome is unknown: how many rows wait together, and whether this is the last one,
   * which shows the message and the actions for all of them
   */
  uncertain?: { count: number; isLast: boolean };
}

const stored: BoundaryStatus = { isNew: false, isSaving: false, isGone: false };

export const statusOf = (statuses: ReadonlyMap<string, BoundaryStatus>, key: string): BoundaryStatus => statuses.get(key) ?? stored;

export interface PendingView {
  /** The boundaries on screen; their ids are keys */
  items: readonly Boundary[];
  /** Only rows that differ from a stored one */
  statuses: ReadonlyMap<string, BoundaryStatus>;
}

/** Applies one operation to the list, by keys */
function apply(items: readonly Boundary[], operation: BoundaryOperation, deletes: readonly DeletedEntry[]): readonly Boundary[] {
  switch (operation.kind) {
    case 'add':
      return addBoundaries(
        items,
        operation.rows.map(({ key, text }) => ({ id: key, type: operation.type, text, description: '', sourceDocumentId: null, version: '' })),
      );
    case 'text':
      return editBoundary(items, operation.key, { text: operation.text });
    case 'describe':
      return editBoundary(items, operation.key, { description: operation.description });
    case 'source':
      return editBoundary(items, operation.key, { sourceDocumentId: operation.sourceDocumentId });
    case 'move':
      return moveBoundary(items, operation.key, operation.type, operation.afterKeys);
    case 'type':
      return changeBoundaryType(items, operation.key, operation.type);
    case 'duplicate':
      return duplicateBoundary(items, operation.key, operation.copyKey);
    case 'remove':
      return removeBoundary(items, operation.key);
    case 'restore': {
      const entry = deletes.find((candidate) => candidate.id === operation.deletedId);
      return entry ? insertBoundary(items, entry.boundary, entry.previousKeys) : items;
    }
  }
}

/** Texts that are not stored stay at the end of their group, where they go once they are, also when others are added after them */
export function withFailedAddsLast(operations: readonly BoundaryOperation[]): readonly BoundaryOperation[] {
  const failedKeys = new Set(operations.filter(({ kind, state }) => kind === 'add' && state === 'failed').flatMap(keysOf));
  const isLast = (operation: BoundaryOperation) => keysOf(operation).some((key) => failedKeys.has(key));
  return failedKeys.size === 0 ? operations : [...operations.filter((operation) => !isLast(operation)), ...operations.filter(isLast)];
}

/**
 * A text or description that could not be stored shows in its own row only. A copy of that row has the stored content, as on the server
 * (011 research R-03). This is the order of the calculation; the order of sending stays
 */
function withFailedEditsLast(operations: readonly BoundaryOperation[]): readonly BoundaryOperation[] {
  const isFailedEdit = ({ kind, state }: BoundaryOperation) => state === 'failed' && (kind === 'text' || kind === 'describe');
  return operations.some(isFailedEdit) ? [...operations.filter((operation) => !isFailedEdit(operation)), ...operations.filter(isFailedEdit)] : operations;
}

/** The stored boundaries (by keys) with every operation applied, and the rows that hold unsaved text of boundaries that are gone */
export function applyOperations(
  storedItems: readonly Boundary[],
  operations: readonly BoundaryOperation[],
  deletes: readonly DeletedEntry[],
): PendingView {
  const items = withFailedEditsLast(withFailedAddsLast(operations)).reduce((list, operation) => apply(list, operation, deletes), storedItems);
  const present = new Set(items.map((item) => item.id));
  const statuses = new Map<string, BoundaryStatus>();
  const gone = new Map<string, Boundary>();
  const update = (key: string, change: Partial<BoundaryStatus>) => statuses.set(key, { ...statusOf(statuses, key), ...change });

  for (const operation of operations) {
    const { kind, key, state, failure } = operation;
    if (kind === 'restore') {
      update(key, { isNew: true, isSaving: true });
    } else if (kind === 'duplicate') {
      update(key, { isDuplicating: true });
      update(operation.copyKey, { isNew: true, isSaving: true });
    } else if (kind === 'source' && present.has(key)) {
      update(key, { isSaving: true });
    } else if (kind === 'add') {
      const { rows } = operation;
      rows.forEach((row, index) =>
        update(row.key, {
          isNew: true,
          ...(state === 'failed' ? { textFailure: failure } : { isSaving: true }),
          ...(state === 'failed' && rows.length > 1 && { uncertain: { count: rows.length, isLast: index === rows.length - 1 } }),
        }),
      );
    } else if (kind === 'text' || kind === 'describe') {
      if (!present.has(key)) {
        // Still on its way: the answer decides what happens to the text
        if (state !== 'failed') {
          continue;
        }
        const [shown] = apply([gone.get(key) ?? { ...operation.lastSeen, id: key }], operation, deletes);
        gone.set(key, shown);
        update(key, { isGone: true });
      }
      if (state !== 'failed') {
        update(key, { isSaving: true });
      } else {
        update(key, kind === 'describe' ? { descriptionFailure: failure } : { textFailure: failure });
      }
    }
  }

  return { items: gone.size > 0 ? [...items, ...gone.values()] : items, statuses };
}
