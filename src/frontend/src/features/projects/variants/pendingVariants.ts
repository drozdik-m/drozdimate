import type { PendingDelete, PendingEdit, PendingOperation, RemoveOperation, RestoreOperation } from '../changes/pendingChange';
import { editItem, insertItem, moveItem, oneGroup } from '../textList/textList';
import { copyName } from './copyName';
import type { VariantItem, VariantStatus } from './variantItem';

// What the person sees is the stored list with the changes on their way applied to it. This file is that calculation.

export interface AddOperation extends PendingOperation {
  kind: 'add';
  name: string;
}

export interface RenameOperation extends PendingEdit<VariantItem> {
  kind: 'rename';
  name: string;
}

/** Adds or removes a module. It is stored at once, and goes back when it is refused */
export interface IncludeOperation extends PendingOperation {
  kind: 'include';
  moduleId: string;
  isIncluded: boolean;
}

/** A drag, to a place after a neighbor */
export interface MoveOperation extends PendingOperation {
  kind: 'move';
  /** The variants it goes after, nearest first; the first one that is there counts */
  afterKeys: readonly string[];
}

/** A copy directly after the variant of `key` */
export interface DuplicateOperation extends PendingOperation {
  kind: 'duplicate';
  copyKey: string;
}

/** An operation that carries what the person typed, which is never dropped silently */
export type TypedOperation = AddOperation | RenameOperation;

/** A delete asks first and is not one of them (018 research R-10), but every queue knows the kinds `remove` and `restore` */
export type VariantOperation = TypedOperation | IncludeOperation | MoveOperation | DuplicateOperation | RemoveOperation | RestoreOperation;

export const isTyped = (operation: VariantOperation): operation is TypedOperation => operation.kind === 'add' || operation.kind === 'rename';

/** The variants an operation concerns */
export const keysOf = (operation: VariantOperation): readonly string[] =>
  operation.kind === 'duplicate' ? [operation.key, operation.copyKey] : [operation.key];

export const grouping = oneGroup<VariantItem>();

/** A variant with a name alone */
export const newVariant = (id: string, name: string): VariantItem => ({ id, name, moduleIds: [], version: '' });

/** The modules with one more or one less. The same object when nothing changes */
export function withModule(moduleIds: readonly string[], moduleId: string, isIncluded: boolean): readonly string[] {
  if (moduleIds.includes(moduleId) === isIncluded) {
    return moduleIds;
  }
  return isIncluded ? [...moduleIds, moduleId] : moduleIds.filter((id) => id !== moduleId);
}

/** Puts a copy directly after a variant. It has no version until it is stored */
export function duplicateVariant(items: readonly VariantItem[], id: string, copyId: string): readonly VariantItem[] {
  const original = items.find((item) => item.id === id);
  const names = items.map(({ name }) => name);
  return original ? insertItem(items, { ...original, id: copyId, name: copyName(original.name, names), version: '' }, [id], grouping) : items;
}

function apply(items: readonly VariantItem[], operation: VariantOperation): readonly VariantItem[] {
  switch (operation.kind) {
    case 'add':
      return [...items, newVariant(operation.key, operation.name)];
    case 'rename':
      return editItem(items, operation.key, { name: operation.name });
    case 'include':
      return items.map((item) =>
        item.id === operation.key ? { ...item, moduleIds: withModule(item.moduleIds, operation.moduleId, operation.isIncluded) } : item,
      );
    case 'move':
      return moveItem(items, operation.key, undefined, operation.afterKeys, grouping);
    case 'duplicate':
      return duplicateVariant(items, operation.key, operation.copyKey);
    default:
      return items;
  }
}

/** New variants that are not stored stay at the end, where they go once they are, also when others are added after them */
export function withFailedAddsLast(operations: readonly VariantOperation[]): readonly VariantOperation[] {
  const failedKeys = new Set(operations.filter(({ kind, state }) => kind === 'add' && state === 'failed').map(({ key }) => key));
  const isLast = (operation: VariantOperation) => keysOf(operation).some((key) => failedKeys.has(key));
  return failedKeys.size === 0 ? operations : [...operations.filter((operation) => !isLast(operation)), ...operations.filter(isLast)];
}

/** A name that could not be stored shows on its own card only. A copy gets the stored one, as on the server */
function withFailedNamesLast(operations: readonly VariantOperation[]): readonly VariantOperation[] {
  const isFailedName = ({ kind, state }: VariantOperation) => kind === 'rename' && state === 'failed';
  return [...operations.filter((operation) => !isFailedName(operation)), ...operations.filter(isFailedName)];
}

export interface VariantsView {
  /** The variants on screen; their ids are keys */
  items: readonly VariantItem[];
  /** Only variants that differ from a stored one */
  statuses: ReadonlyMap<string, VariantStatus>;
}

const stored: VariantStatus = { isNew: false, isSaving: false, isGone: false };

export const statusOf = (statuses: ReadonlyMap<string, VariantStatus>, key: string): VariantStatus => statuses.get(key) ?? stored;

/** The stored variants by keys with every change applied, and the cards that hold unsaved names of variants that are gone */
export function viewVariants(
  storedItems: readonly VariantItem[],
  { operations, keysById }: { operations: readonly VariantOperation[]; keysById: ReadonlyMap<string, string> },
): VariantsView {
  const byKeys = storedItems.map((item) => {
    const key = keysById.get(item.id);
    return key === undefined || key === item.id ? item : { ...item, id: key };
  });
  const items = withFailedNamesLast(withFailedAddsLast(operations)).reduce(apply, byKeys);
  const present = new Set(items.map(({ id }) => id));
  const gone: VariantItem[] = [];
  const statuses = new Map<string, VariantStatus>();
  const update = (key: string, change: Partial<VariantStatus>) => statuses.set(key, { ...statusOf(statuses, key), ...change });

  for (const operation of operations) {
    const { key, state, failure } = operation;
    if (operation.kind === 'add') {
      update(key, { isNew: true, ...(state === 'failed' ? { nameFailure: failure } : { isSaving: true }) });
    } else if (operation.kind === 'duplicate') {
      update(key, { isDuplicating: true });
      update(operation.copyKey, { isNew: true, isSaving: true });
    } else if (operation.kind === 'rename' && state === 'failed') {
      if (!present.has(key)) {
        gone.push({ ...operation.lastSeen, id: key, name: operation.name });
      }
      update(key, { nameFailure: failure, ...(!present.has(key) && { isGone: true }) });
    } else if (present.has(key)) {
      update(key, { isSaving: true });
    }
  }
  return { items: gone.length > 0 ? [...items, ...gone] : items, statuses };
}

/** No variant can be undeleted, but every queue has a type for it */
export type DeletedVariant = PendingDelete<TypedOperation>;
