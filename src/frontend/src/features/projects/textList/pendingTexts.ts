import type { ChangeFailure, PendingDelete, PendingEdit, PendingOperation, RemoveOperation, RestoreOperation, RowStatus } from '../changes/pendingChange';
import { addItems, duplicateItem, editItem, insertItem, moveItem, removeItem, type Grouping, type TextItem } from './textList';

// What the person sees is the stored list with the changes on their way applied to it. This file is that calculation.

/** The types one kind of list works with */
export interface TextListTypes {
  item: TextItem;
  /** The groups of the list, `undefined` for a list that is one group */
  group: string | undefined;
  /** What a person can type for an entry, each stored and refused on its own */
  field: string;
  /** Operations only this list has */
  own: PendingOperation;
  /** What the server answers to a delete */
  copy: object;
}

export interface AddOperation<T extends TextListTypes> extends PendingOperation {
  kind: 'add';
  group: T['group'];
  /** One per typed text or pasted line. `key` of the operation is that of the first one */
  rows: readonly { key: string; text: string }[];
}

/** A change of something typed. It stays until it is stored or discarded */
export interface EditOperation<T extends TextListTypes> extends PendingEdit<T['item']> {
  kind: 'edit';
  field: T['field'];
  change: Partial<T['item']>;
}

/** A value picked from given ones, such as a source. It is stored at once, and goes back when it is refused */
export interface ChooseOperation<T extends TextListTypes> extends PendingOperation {
  kind: 'choose';
  property: keyof T['item'];
  change: Partial<T['item']>;
  /** The version the choice was made from; `undefined` for an entry made here */
  baseVersion: string | undefined;
}

/** Gives an entry a module of its own, or none. Like a choice, but with the version of the module, so it never conflicts with the content */
export interface AssignOperation extends PendingOperation {
  kind: 'assign';
  moduleId: string | null;
  /** The version of the module the choice was made from; `undefined` for an entry made here */
  baseVersion: string | undefined;
  /** The name of a module that was added for this entry */
  addedModule?: string;
}

/** A drag, to a place next to a neighbor */
export interface MoveOperation<T extends TextListTypes> extends PendingOperation {
  kind: 'move';
  group: T['group'];
  /** The entries it goes after, nearest first; the first one that is there counts */
  afterKeys: readonly string[];
}

/** A copy directly after the entry of `key` */
export interface DuplicateOperation extends PendingOperation {
  kind: 'duplicate';
  copyKey: string;
}

/** An operation that carries what the person typed, which is never dropped silently */
export type TypedOperation<T extends TextListTypes> = AddOperation<T> | EditOperation<T>;

/** The operations every list has */
export type SharedOperation<T extends TextListTypes> =
  | TypedOperation<T>
  | ChooseOperation<T>
  | AssignOperation
  | MoveOperation<T>
  | DuplicateOperation
  | RemoveOperation
  | RestoreOperation;

export type TextOperation<T extends TextListTypes> = SharedOperation<T> | T['own'];

const sharedKinds: ReadonlySet<string> = new Set<SharedOperation<TextListTypes>['kind']>(['add', 'edit', 'choose', 'assign', 'move', 'duplicate', 'remove', 'restore']);

export const isShared = <T extends TextListTypes>(operation: TextOperation<T>): operation is SharedOperation<T> => sharedKinds.has(operation.kind);

export const isTyped = <T extends TextListTypes>(operation: TextOperation<T>): operation is TypedOperation<T> =>
  operation.kind === 'add' || operation.kind === 'edit';

/** The rows an operation concerns */
export function keysOf<T extends TextListTypes>(operation: TextOperation<T>): readonly string[] {
  if (!isShared<T>(operation)) {
    return [operation.key];
  }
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
export interface DeletedText<T extends TextListTypes> extends PendingDelete<TypedOperation<T>, T['copy']> {
  /** As it was deleted; its id is its key */
  item: T['item'];
}

/** The fields every list has */
export type TextField = 'text' | 'description';

/** How a row stands apart from the stored entries. `textFailure` is also that of a failed add */
export type TextStatus<Field extends string = TextField> = RowStatus & {
  /** A copy of it is being made */
  isDuplicating?: boolean;
  /**
   * For a pasted list whose outcome is unknown: how many rows wait together, and whether this is the last one,
   * which shows the message and the actions for all of them
   */
  uncertain?: { count: number; isLast: boolean };
} & { [Name in Field as `${Name}Failure`]?: ChangeFailure };

const stored: RowStatus = { isNew: false, isSaving: false, isGone: false };

export const statusOf = <Field extends string>(statuses: ReadonlyMap<string, TextStatus<Field>>, key: string): TextStatus<Field> =>
  statuses.get(key) ?? (stored as TextStatus<Field>);

/** Why something typed for an entry is not stored */
export const failureOf = <Field extends string>(status: TextStatus<Field>, field: Field) =>
  (status as { [name: string]: unknown })[`${field}Failure`] as ChangeFailure | undefined;

export interface TextListView<T extends TextListTypes> {
  /** The entries on screen; their ids are keys */
  items: readonly T['item'][];
  /** Only rows that differ from a stored one */
  statuses: ReadonlyMap<string, TextStatus<T['field']>>;
}

/** What only one kind of list knows about its entries */
export interface TextListRules<T extends TextListTypes> {
  grouping: Grouping<T['item'], T['group']>;
  /** An entry that has only its text. `items` are those that are there already */
  create: (key: string, text: string, group: T['group'], items: readonly T['item'][]) => T['item'];
  applyOwn: (items: readonly T['item'][], operation: T['own']) => readonly T['item'][];
}

/** Applies one operation to the list, by keys */
function apply<T extends TextListTypes>(
  { grouping, create, applyOwn }: TextListRules<T>,
  items: readonly T['item'][],
  operation: TextOperation<T>,
  deletes: readonly DeletedText<T>[],
): readonly T['item'][] {
  if (!isShared<T>(operation)) {
    return applyOwn(items, operation);
  }
  switch (operation.kind) {
    case 'add':
      return addItems(
        items,
        operation.rows.map(({ key, text }) => create(key, text, operation.group, items)),
      );
    case 'edit':
    case 'choose':
      return editItem(items, operation.key, operation.change);
    case 'assign':
      return editItem(items, operation.key, { moduleId: operation.moduleId } as Partial<T['item']>);
    case 'move':
      return moveItem(items, operation.key, operation.group, operation.afterKeys, grouping);
    case 'duplicate':
      return duplicateItem(items, operation.key, operation.copyKey, grouping);
    case 'remove':
      return removeItem(items, operation.key);
    case 'restore': {
      const entry = deletes.find((candidate) => candidate.id === operation.deletedId);
      return entry ? insertItem(items, entry.item, entry.previousKeys, grouping) : items;
    }
  }
}

/** Texts that are not stored stay at the end of their group, where they go once they are, also when others are added after them */
export function withFailedAddsLast<T extends TextListTypes>(operations: readonly TextOperation<T>[]): readonly TextOperation<T>[] {
  const failedKeys = new Set(operations.filter(({ kind, state }) => kind === 'add' && state === 'failed').flatMap((operation) => keysOf<T>(operation)));
  const isLast = (operation: TextOperation<T>) => keysOf<T>(operation).some((key) => failedKeys.has(key));
  return failedKeys.size === 0 ? operations : [...operations.filter((operation) => !isLast(operation)), ...operations.filter(isLast)];
}

/**
 * Something typed that could not be stored shows in its own row only. A copy of that row has the stored content, as on the server
 * (011 research R-03). This is the order of the calculation; the order of sending stays
 */
function withFailedEditsLast<T extends TextListTypes>(operations: readonly TextOperation<T>[]): readonly TextOperation<T>[] {
  const isFailedEdit = ({ kind, state }: TextOperation<T>) => state === 'failed' && kind === 'edit';
  return operations.some(isFailedEdit) ? [...operations.filter((operation) => !isFailedEdit(operation)), ...operations.filter(isFailedEdit)] : operations;
}

/** The stored entries (by keys) with every operation applied, and the rows that hold unsaved text of entries that are gone */
function applyOperations<T extends TextListTypes>(
  rules: TextListRules<T>,
  storedItems: readonly T['item'][],
  operations: readonly TextOperation<T>[],
  deletes: readonly DeletedText<T>[],
): TextListView<T> {
  type Status = TextStatus<T['field']>;
  const items = withFailedEditsLast<T>(withFailedAddsLast<T>(operations)).reduce((list, operation) => apply(rules, list, operation, deletes), storedItems);
  const present = new Set(items.map((item) => item.id));
  const statuses = new Map<string, Status>();
  const gone = new Map<string, T['item']>();
  const update = (key: string, change: Partial<TextStatus>) => statuses.set(key, { ...statusOf(statuses, key), ...change });
  const fail = (key: string, field: T['field'], failure: ChangeFailure | undefined) => update(key, { [`${field}Failure`]: failure });

  for (const operation of operations) {
    if (!isShared<T>(operation)) {
      continue;
    }
    const { key, state, failure } = operation;
    if (operation.kind === 'restore') {
      update(key, { isNew: true, isSaving: true });
    } else if (operation.kind === 'duplicate') {
      update(key, { isDuplicating: true });
      update(operation.copyKey, { isNew: true, isSaving: true });
    } else if ((operation.kind === 'choose' || operation.kind === 'assign') && present.has(key)) {
      update(key, { isSaving: true });
    } else if (operation.kind === 'add') {
      const { rows } = operation;
      rows.forEach((row, index) =>
        update(row.key, {
          isNew: true,
          ...(state === 'failed' ? { textFailure: failure } : { isSaving: true }),
          ...(state === 'failed' && rows.length > 1 && { uncertain: { count: rows.length, isLast: index === rows.length - 1 } }),
        }),
      );
    } else if (operation.kind === 'edit') {
      if (!present.has(key)) {
        // Still on its way: the answer decides what happens to the text
        if (state !== 'failed') {
          continue;
        }
        const [shown] = apply(rules, [gone.get(key) ?? { ...operation.lastSeen, id: key }], operation, deletes);
        gone.set(key, shown);
        update(key, { isGone: true });
      }
      if (state !== 'failed') {
        update(key, { isSaving: true });
      } else {
        fail(key, operation.field, failure);
      }
    }
  }

  return { items: gone.size > 0 ? [...items, ...gone.values()] : items, statuses };
}

/** The stored list by keys, with the changes on their way applied */
export function viewTexts<T extends TextListTypes>(
  rules: TextListRules<T>,
  storedItems: readonly T['item'][],
  { operations, deletes, keysById }: { operations: readonly TextOperation<T>[]; deletes: readonly DeletedText<T>[]; keysById: ReadonlyMap<string, string> },
): TextListView<T> {
  const byKeys =
    keysById.size === 0
      ? storedItems
      : storedItems.map((item) => {
          const key = keysById.get(item.id);
          return key === undefined || key === item.id ? item : { ...item, id: key };
        });
  return applyOperations(rules, byKeys, operations, deletes);
}
