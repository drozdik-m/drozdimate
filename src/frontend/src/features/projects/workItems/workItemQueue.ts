import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError } from '@/lib/api/idempotency';
import { toEstimate, type DeletedWorkItems, type WorkItem, type WorkItemModuleChange } from '../api';
import {
  sendAdd,
  sendAssign,
  sendDelete,
  sendDescribe,
  sendDuplicate,
  sendEstimate,
  sendMove,
  sendRename,
  sendRestore,
  sendRestoreModules,
  type AddWorkItemBody,
  type AssignModuleBody,
  type DescribeWorkItemBody,
  type EstimateWorkItemBody,
  type MoveWorkItemBody,
  type RenameWorkItemBody,
  type RestoreWorkItemModulesBody,
  type RestoreWorkItemsBody,
} from '../api/workItemRequests';
import { ChangeQueue, isNotFound, noAnswerMessage, type ChangeQueueState, type QueueNotice, type QueueTexts } from '../changes/changeQueue';
import type { ChangeFailure, RestoreOperation } from '../changes/pendingChange';
import { estimateOf, isSameEstimate, isSameTexts, readEstimate, toEstimateTexts, type EstimateTexts } from '../estimation/estimate';
import { addedOnlyMessage, followsMessage } from '../variants/assignMessages';
import { modulesOfWorkItems } from '../variants/entryModules';
import { describeDeleted, restoredNote, withDeletedSiblings } from './deletedWorkItems';
import {
  applyOperations,
  fieldOf,
  isTyped,
  type AssignOperation,
  type DeletedEntry,
  type PendingView,
  type RestoreModulesOperation,
  type TypedOperation,
  type WorkItemField,
  type WorkItemOperation,
} from './pendingWorkItems';
import {
  isBranchMessage,
  lostModulesMessage,
  movedModuleMessage,
  nowFollowMessage,
  refusalMessage,
  skippedModulesMessage,
} from './workItemMessages';
import { ancestorsOf, assignWorkItem, editWorkItem, moveWorkItem, previousSiblingsOf, removeWorkItem, subtreeOf, type WorkItemPlace } from './workItemTree';

interface DraftBase {
  /** The edited item, or the key a new one will get */
  key: string;
  baseVersion?: string;
}

/** What an open input holds that is not handed to the queue yet */
export type WorkItemDraft =
  | (DraftBase & { kind: 'new'; place: WorkItemPlace; text: string })
  | (DraftBase & { kind: 'name' | 'description'; text: string })
  | (DraftBase & { kind: 'estimate'; texts: EstimateTexts });

export interface WorkItemQueueTypes {
  item: WorkItem;
  operation: WorkItemOperation;
  typed: TypedOperation;
  field: WorkItemField;
  draft: WorkItemDraft;
  deleted: DeletedEntry;
  target: 'name';
}

export type WorkItemNotice = QueueNotice;
export type WorkItemQueueState = ChangeQueueState<WorkItemQueueTypes>;

const isSameDraft = (a: WorkItemDraft, b: WorkItemDraft) =>
  a.kind === 'estimate' ? b.kind === 'estimate' && isSameTexts(a.texts, b.texts) : b.kind !== 'estimate' && a.text === b.text;

const branchFailure: ChangeFailure = { reason: 'refused', message: isBranchMessage };

/** The changes of one project's work items */
export class WorkItemQueue extends ChangeQueue<WorkItemQueueTypes> {
  protected readonly texts: QueueTexts = {
    gone: 'This item was deleted by someone else.',
    restorePlaceGone: 'Its area no longer exists.',
    changedCodes: ['WorkItemChanged', 'WorkItemEstimateChanged'],
    refusal: refusalMessage,
  };

  /** The items on screen, by keys */
  view(): PendingView {
    return viewWorkItems(this.options.read(), this.state);
  }

  protected isTyped(operation: WorkItemOperation): operation is TypedOperation {
    return isTyped(operation);
  }

  protected fieldOf(operation: TypedOperation): WorkItemField {
    return fieldOf(operation);
  }

  protected versionOf(item: WorkItem, field: WorkItemField): string {
    return field === 'estimate' ? item.estimateVersion : item.version;
  }

  protected isSameDraft(a: WorkItemDraft, b: WorkItemDraft): boolean {
    return isSameDraft(a, b);
  }

  // ---- Changes, called by the page

  /** Adds an item after the last one under its parent; returns its key */
  add(place: WorkItemPlace, name: string, key: string = createIdempotencyKey()): string {
    this.push({ kind: 'add', id: createIdempotencyKey(), key, state: 'waiting', place, name });
    return key;
  }

  /** `baseVersion` is the version shown when the person started to type */
  rename(key: string, name: string, baseVersion?: string) {
    const add = this.state.operations.find((operation) => operation.kind === 'add' && operation.key === key);
    if (add?.kind === 'add' && add.request === undefined) {
      this.replace({ ...add, name, state: 'waiting', failure: undefined });
      void this.run();
      return;
    }
    this.changeContent('name', key, baseVersion, (base) => ({ ...base, kind: 'rename', name }));
  }

  describe(key: string, description: string, baseVersion?: string) {
    this.changeContent('description', key, baseVersion, (base) => ({ ...base, kind: 'describe', description }));
  }

  /** Stores the typed numbers, which must form an estimate or all be empty. `baseVersion` is the version of the estimate shown when the person started */
  estimate(key: string, texts: EstimateTexts, baseVersion?: string) {
    this.changeContent('estimate', key, baseVersion, (base) => ({ ...base, kind: 'estimate', texts }));
  }

  /**
   * Gives an item a module of its own, or none. Two presses that are not sent yet become one request (018 research R-20).
   * An item that follows another one, or has this module already, stays as it is. `addedModule` names a module that was added for this item
   */
  assign(key: string, moduleId: string | null, addedModule?: string) {
    const { items } = this.view();
    const item = items.find((candidate) => candidate.id === key);
    if (!item || assignWorkItem(items, key, moduleId) === items) {
      return;
    }
    const waiting = this.state.operations.find(
      (operation): operation is AssignOperation => operation.kind === 'assign' && operation.key === key && operation.request === undefined,
    );
    if (waiting) {
      this.replace({ ...waiting, moduleId, addedModule });
      return;
    }
    this.push({ kind: 'assign', id: createIdempotencyKey(), key, state: 'waiting', moduleId, baseVersion: item.moduleVersion || undefined, addedModule });
  }

  /** Moves an item with its subtree. A message only tells when its module changed: reordering makes many moves */
  move(key: string, place: WorkItemPlace, afterKey: string | null) {
    const { items } = this.view();
    if (!items.some((candidate) => candidate.id === key)) {
      return;
    }
    this.pushMove(key, place, afterKey === null ? [] : [afterKey, ...previousSiblingsOf(items, afterKey)]);
    this.reveal(key, 'handle');
  }

  /** Copies an item with its subtree as its next sibling; returns the key of the copy */
  duplicate(key: string): string | undefined {
    const { items, statuses } = this.view();
    const subtree = subtreeOf(items, key);
    // A second click while the first copy is being made would copy twice
    if (subtree.length === 0 || statuses.get(key)?.isDuplicating) {
      return undefined;
    }
    const copyKeys = new Map(subtree.map((item) => [item.id, createIdempotencyKey()]));
    this.push({ kind: 'duplicate', id: createIdempotencyKey(), key, state: 'waiting', copyKeys });
    const copyKey = copyKeys.get(key);
    if (copyKey) {
      this.reveal(copyKey, 'name');
    }
    this.options.notify({ tone: 'success', title: `Duplicated “${subtree[0].name}”` });
    return copyKey;
  }

  /** Deletes an item with its subtree and offers to undo it */
  remove(key: string) {
    const { items } = this.view();
    const subtree = subtreeOf(items, key);
    if (subtree.length === 0) {
      return;
    }
    const keys = new Set(subtree.map((item) => item.id));
    const id = createIdempotencyKey();
    const { areaId, parentWorkItemId } = subtree[0];
    const place = { areaId, parentWorkItemId };
    const entry: DeletedEntry = {
      id,
      key,
      title: describeDeleted(subtree),
      place,
      // An undo gives the items new versions
      subtree: subtree.map((item) => ({ ...item, version: '', estimateVersion: '', moduleVersion: '' })),
      previousKeys: this.withDeleted(key, place, previousSiblingsOf(items, key)),
      state: 'ready',
      // What could not be saved leaves with its row and comes back with it
      typed: [...this.parkedOf(keys), ...this.openEstimatesOf(keys)],
    };
    this.pushDelete(entry, keys);
  }

  /** Numbers in open inputs of these items, which cannot be stored as they are, as failed changes */
  private openEstimatesOf(keys: ReadonlySet<string>): TypedOperation[] {
    return [...this.state.drafts.values()].flatMap((draft) => {
      const reading = draft.kind === 'estimate' && keys.has(draft.key) ? readEstimate(draft.texts, null) : undefined;
      const operation = reading && 'message' in reading ? this.failedFrom(draft, { reason: 'refused', message: reading.message }) : undefined;
      return operation ? [operation] : [];
    });
  }

  protected override retried(operation: TypedOperation): TypedOperation {
    const reading = operation.kind === 'estimate' ? readEstimate(operation.texts, null) : undefined;
    // Numbers of an item that got children while they were typed, and is a leaf again
    return reading && 'message' in reading
      ? { ...operation, failure: { reason: 'refused', message: reading.message } }
      : super.retried(operation);
  }

  /** Adds an item that someone else deleted again, at the end of its area's top level */
  saveAsNew(key: string) {
    const item = this.view().items.find((candidate) => candidate.id === key);
    if (!item) {
      return;
    }
    const typed = this.failedOf(key, 'estimate').pop();
    const texts = typed?.kind === 'estimate' ? typed.texts : toEstimateTexts(item.estimate);
    this.set({ operations: this.state.operations.filter((operation) => operation.key !== key) });
    const newKey = this.add({ areaId: item.areaId, parentWorkItemId: null }, item.name);
    if (item.description !== '') {
      this.describe(newKey, item.description);
    }
    // Incomplete numbers cannot be stored, and empty ones are what a new item has
    if (estimateOf(texts)) {
      this.estimate(newKey, texts);
    }
    if (item.moduleId !== null) {
      this.assign(newKey, item.moduleId);
    }
    this.reveal(newKey, 'handle');
  }

  /** Also closes what was typed for an area that is gone, or as the estimate of an item that has children now */
  override reconcile(areaIds?: ReadonlySet<string>) {
    this.resolveDeletes();
    this.closeDrafts(areaIds);
  }

  protected closeDrafts(areaIds?: ReadonlySet<string>) {
    if (this.state.drafts.size === 0) {
      return;
    }
    const { items } = this.view();
    const present = new Set(items.map((item) => item.id));
    const parents = new Set(items.map((item) => item.parentWorkItemId));
    const isPlaceGone = ({ areaId, parentWorkItemId }: WorkItemPlace) =>
      (parentWorkItemId !== null && !present.has(parentWorkItemId)) || (areaIds !== undefined && !areaIds.has(areaId));

    for (const [id, draft] of this.state.drafts) {
      const { kind, key } = draft;
      const isBranch = kind === 'estimate' && parents.has(key);
      if (kind === 'new' ? !isPlaceGone(draft.place) : present.has(key) && !isBranch) {
        continue;
      }
      this.closeDraft(id, draft, present.has(key) ? branchFailure : this.goneFailure);
    }
  }

  protected failedFrom(draft: WorkItemDraft, failure: ChangeFailure): TypedOperation | undefined {
    const { kind, key, baseVersion } = draft;
    const base = { id: createIdempotencyKey(), key, state: 'failed', failure } as const;
    const isEmpty = kind === 'estimate' ? estimateOf(draft.texts) === null : draft.text.trim() === '';
    if (isEmpty) {
      return undefined;
    }
    if (kind === 'new') {
      return { ...base, kind: 'add', place: draft.place, name: draft.text.trim() };
    }
    const lastSeen = this.lastSeen.get(key);
    if (!lastSeen) {
      return undefined;
    }
    const typed = { ...base, baseVersion, lastSeen };
    switch (kind) {
      case 'name':
        return { ...typed, kind: 'rename', name: draft.text.trim() };
      case 'description':
        return { ...typed, kind: 'describe', description: draft.text };
      case 'estimate':
        return { ...typed, kind: 'estimate', texts: draft.texts };
    }
  }

  protected override push(operation: WorkItemOperation) {
    super.push(operation);
    if (operation.kind === 'add' || operation.kind === 'move') {
      // The new parent may have open numbers, whose inputs close now
      this.closeDrafts();
    }
  }

  private pushMove(key: string, place: WorkItemPlace, afterKeys: readonly string[], isUndo?: boolean): string {
    const id = createIdempotencyKey();
    this.push({ kind: 'move', id, key, state: 'waiting', place, afterKeys, isUndo });
    return id;
  }

  private withDeleted(key: string, { areaId, parentWorkItemId }: WorkItemPlace, previousSiblingIds: readonly string[]): string[] {
    const earlier = this.state.deletes
      .filter((entry) => entry.key !== key && entry.state !== 'unresolved')
      .map((entry) => ({ id: entry.key, ...entry.place, previousSiblingIds: entry.previousKeys }));
    return withDeletedSiblings({ id: key, areaId, parentWorkItemId, previousSiblingIds }, earlier);
  }

  // ---- Sending

  protected requestFor(operation: WorkItemOperation): unknown {
    const placeOf = ({ areaId, parentWorkItemId }: WorkItemPlace) => {
      const parentId = parentWorkItemId === null ? null : this.idOf(parentWorkItemId);
      return parentId === undefined ? undefined : { areaId, parentWorkItemId: parentId };
    };

    if (operation.kind === 'add') {
      const place = placeOf(operation.place);
      return place && ({ ...place, name: operation.name } satisfies AddWorkItemBody);
    }
    if (operation.kind === 'restore') {
      return this.restoreRequestFor(operation);
    }

    const itemId = this.idOf(operation.key);
    if (itemId === undefined) {
      return undefined;
    }
    switch (operation.kind) {
      case 'rename':
      case 'describe': {
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find((item) => item.id === itemId)?.version;
        if (version === undefined) {
          return undefined;
        }
        const body =
          operation.kind === 'rename'
            ? ({ name: operation.name, version } satisfies RenameWorkItemBody)
            : ({ description: operation.description, version } satisfies DescribeWorkItemBody);
        return { itemId, body };
      }
      case 'estimate': {
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find((item) => item.id === itemId)?.estimateVersion;
        const estimate = estimateOf(operation.texts);
        return version === undefined || estimate === undefined ? undefined : { itemId, body: { estimate, version } satisfies EstimateWorkItemBody };
      }
      case 'move': {
        const place = placeOf(operation.place);
        const afterItemId = operation.afterKeys.map((key) => this.idOf(key)).find((id) => id !== undefined) ?? null;
        return place && { itemId, body: { ...place, afterItemId } satisfies MoveWorkItemBody };
      }
      case 'assign': {
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find((item) => item.id === itemId)?.moduleVersion;
        return version === undefined ? undefined : { itemId, body: { moduleId: operation.moduleId, version } satisfies AssignModuleBody };
      }
      case 'restoreModules': {
        const { moduleId, version } = operation;
        const below = operation.below.flatMap(({ key, ...former }) => {
          const workItemId = this.idOf(key);
          return workItemId === undefined ? [] : [{ workItemId, ...former }];
        });
        return { itemId, body: { moduleId, version, below } satisfies RestoreWorkItemModulesBody };
      }
      default:
        return { itemId };
    }
  }

  private restoreRequestFor({ deletedId }: RestoreOperation): RestoreWorkItemsBody | undefined {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry?.copy) {
      return undefined;
    }
    const { areaId, parentWorkItemId, items, riskLinks } = entry.copy;
    return {
      areaId,
      // The parent may have been deleted and restored since, with a new id
      parentWorkItemId: parentWorkItemId === null ? null : this.currentIdOf(parentWorkItemId),
      previousSiblingIds: entry.previousKeys.map((key) => this.idOf(key)).filter((id) => id !== undefined),
      items,
      // So may the risks that were linked
      riskLinks: riskLinks.map(({ riskId, workItemId }) => ({ riskId: this.linkedFrom?.currentIdOf(riskId) ?? riskId, workItemId })),
    };
  }

  protected async request(operation: WorkItemOperation) {
    const { projectId } = this.options;
    const { id, key, request } = operation;

    switch (operation.kind) {
      case 'add': {
        const item = await sendAdd(projectId, id, request as AddWorkItemBody);
        this.link(item.id, key);
        await this.store((items) => [...items.filter((other) => other.id !== item.id), item]);
        break;
      }
      case 'rename':
      case 'describe': {
        const { itemId, body } = request as { itemId: string; body: RenameWorkItemBody & DescribeWorkItemBody };
        const item = operation.kind === 'rename' ? await sendRename(projectId, id, itemId, body) : await sendDescribe(projectId, id, itemId, body);
        this.followVersion(body.version, item.version);
        // The estimate has a version of its own, and the answer may be older than a change of it
        await this.store((items) => editWorkItem(items, itemId, { name: item.name, description: item.description, version: item.version }));
        break;
      }
      case 'estimate': {
        const { itemId, body } = request as { itemId: string; body: EstimateWorkItemBody };
        const { estimate, estimateVersion } = await sendEstimate(projectId, id, itemId, body);
        this.followVersion(body.version, estimateVersion);
        await this.store((items) => editWorkItem(items, itemId, { estimate, estimateVersion }));
        break;
      }
      case 'move': {
        const { itemId, body } = request as { itemId: string; body: MoveWorkItemBody };
        const { item, moduleChanges } = await sendMove(projectId, id, itemId, body);
        const before = this.options.read();
        await this.storeModules(moduleChanges, (items) => moveWorkItem(items, itemId, body, body.afterItemId));
        if (!operation.isUndo) {
          this.tellMovedModule(key, item, before, moduleChanges);
        }
        break;
      }
      case 'assign': {
        const { itemId, body } = request as { itemId: string; body: AssignModuleBody };
        const changes = await sendAssign(projectId, id, itemId, body);
        await this.storeModules(changes);
        const lostCount = changes.filter(({ workItemId }) => workItemId !== itemId).length;
        if (lostCount > 0) {
          this.options.notify({
            tone: 'success',
            title: nowFollowMessage(lostCount, this.nameOfModule(operation.moduleId)),
            undo: () => this.undoModules(key, changes),
          });
        }
        break;
      }
      case 'restoreModules': {
        const { itemId, body } = request as { itemId: string; body: RestoreWorkItemModulesBody };
        const changes = await sendRestoreModules(projectId, id, itemId, body);
        await this.storeModules(changes);
        const skippedCount = operation.below.length - changes.filter(({ workItemId }) => workItemId !== itemId).length;
        if (skippedCount > 0) {
          this.options.notify({ tone: 'success', title: skippedModulesMessage(skippedCount) });
        }
        break;
      }
      case 'duplicate': {
        const { itemId } = request as { itemId: string };
        const copies = await sendDuplicate(projectId, id, itemId);
        this.linkCopies(subtreeOf(this.view().items, operation.copyKeys.get(key) ?? ''), copies);
        await this.store((items) => {
          const others = withoutItems(items, copies);
          const at = others.findIndex((item) => item.id === itemId) + 1;
          return [...others.slice(0, at), ...copies, ...others.slice(at)];
        });
        break;
      }
      case 'remove': {
        const { itemId } = request as { itemId: string };
        this.recordCopy(id, await sendDelete(projectId, id, itemId));
        await this.store((items) => removeWorkItem(items, itemId));
        break;
      }
      case 'restore':
        await this.sendRestore(operation);
        break;
    }
  }

  /** Applies changes of own modules to the stored list, after `update` */
  private async storeModules(changes: readonly WorkItemModuleChange[], update: (items: readonly WorkItem[]) => readonly WorkItem[] = (items) => items) {
    const changesById = new Map(changes.map((change) => [change.workItemId, change]));
    await this.store((items) =>
      update(items).map((item) => {
        const change = changesById.get(item.id);
        if (!change) {
          return item;
        }
        this.followVersion(item.moduleVersion, change.moduleVersion);
        return { ...item, moduleId: change.moduleId, moduleVersion: change.moduleVersion };
      }),
    );
  }

  private nameOfModule(moduleId: string | null): string {
    return (moduleId !== null && this.modules?.nameOf(moduleId)) || 'its module';
  }

  /** Says which module a moved item has now, and how many own modules the move removed, which "Undo" brings back with the former place */
  private tellMovedModule(key: string, moved: WorkItem, before: readonly WorkItem[], changes: readonly WorkItemModuleChange[]) {
    const from = modulesOfWorkItems(before).get(moved.id)?.moduleId ?? null;
    const to = modulesOfWorkItems(this.options.read()).get(moved.id)?.moduleId ?? null;
    const messages = [
      ...(from === to ? [] : [movedModuleMessage(moved.name, to === null ? null : this.nameOfModule(to))]),
      ...(changes.length === 0 ? [] : [lostModulesMessage(changes.length)]),
    ];
    const [title, description] = messages;
    if (title === undefined) {
      return;
    }
    const former = before.find((item) => item.id === moved.id);
    const afterKeys = previousSiblingsOf(before, moved.id).map((id) => this.keyOf(id));
    const undo = () => {
      if (former) {
        const parentWorkItemId = former.parentWorkItemId && this.keyOf(former.parentWorkItemId);
        this.undoModules(key, changes, moved.moduleVersion, this.pushMove(key, { areaId: former.areaId, parentWorkItemId }, afterKeys, true));
      }
    };
    this.options.notify({ tone: 'success', title, description, ...(changes.length > 0 && { undo }) });
  }

  /** Brings back the own modules that these changes of an item removed. `version` is that of the item when it is not among them */
  private undoModules(key: string, changes: readonly WorkItemModuleChange[], version = '', afterMove?: string) {
    const itemId = this.idOf(key);
    const own = changes.find(({ workItemId }) => workItemId === itemId);
    const below = changes.flatMap(({ workItemId, previousModuleId, moduleVersion }) =>
      workItemId === itemId || previousModuleId === null ? [] : [{ key: this.keyOf(workItemId), moduleId: previousModuleId, version: moduleVersion }],
    );
    this.push({
      kind: 'restoreModules',
      id: createIdempotencyKey(),
      key,
      state: 'waiting',
      moduleId: own?.previousModuleId ?? null,
      version: own?.moduleVersion ?? version,
      below,
      afterMove,
    });
    this.reveal(key, 'handle');
  }

  /** Gives the server's copies the keys of the ones on screen, matching the trees from the root down */
  private linkCopies(shown: readonly WorkItem[], copies: readonly WorkItem[]) {
    const ids = new Set(copies.map((copy) => copy.id));
    const link = (shownParent: string | null, copyParent: string | null) => {
      const shownChildren = shownParent === null ? shown.slice(0, 1) : shown.filter((item) => item.parentWorkItemId === shownParent);
      const copyChildren = copies.filter((copy) =>
        copyParent === null ? !ids.has(copy.parentWorkItemId ?? '') : copy.parentWorkItemId === copyParent,
      );
      copyChildren.forEach((copy, index) => {
        const match = shownChildren[index];
        if (match) {
          this.link(copy.id, match.id);
          link(match.id, copy.id);
        }
      });
    };
    link(null, null);
  }

  /** Keeps the server's copy of a delete, which includes changes of other members that this page had not seen */
  private recordCopy(deletedId: string, copy: DeletedWorkItems) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry) {
      return;
    }
    const place = { areaId: copy.areaId, parentWorkItemId: copy.parentWorkItemId === null ? null : this.keyOf(copy.parentWorkItemId) };
    const subtree = copy.items.map((item, index): WorkItem => ({
      id: this.keyOf(item.id),
      areaId: copy.areaId,
      parentWorkItemId: index === 0 ? place.parentWorkItemId : item.parentWorkItemId && this.keyOf(item.parentWorkItemId),
      name: item.name,
      description: item.description,
      version: '',
      estimate: toEstimate(item.estimate),
      estimateVersion: '',
      moduleId: item.moduleId,
      moduleVersion: '',
    }));
    const previousKeys = this.withDeleted(
      entry.key,
      place,
      copy.previousSiblingIds.map((id) => this.keyOf(id)),
    );
    this.replaceDelete({ ...entry, copy, place, subtree, previousKeys, title: describeDeleted(subtree) });
  }

  private async sendRestore({ id, deletedId, request }: RestoreOperation) {
    const { projectId } = this.options;
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    const body = request as RestoreWorkItemsBody;
    const { items, newIds, atTopLevel, moduleRemoved } = await sendRestore(projectId, id, body);

    newIds.forEach((newId, oldId) => this.link(newId, this.keyOf(oldId)));
    const root = items.find((item) => !items.some((other) => other.id === item.parentWorkItemId));
    await this.store((current) => {
      const others = withoutItems(current, items);
      const siblings = new Set(
        others.filter((item) => item.areaId === root?.areaId && item.parentWorkItemId === root.parentWorkItemId).map((item) => item.id),
      );
      const neighbor = body.previousSiblingIds.find((siblingId) => siblings.has(siblingId));
      const at = atTopLevel ? others.length : neighbor === undefined ? 0 : others.findIndex((item) => item.id === neighbor) + 1;
      return [...others.slice(0, at), ...items, ...others.slice(at)];
    });

    if (entry) {
      this.finishRestore(entry, items, restoredNote({ atTopLevel, moduleRemoved }));
    }
  }

  protected isSeen(operation: TypedOperation, restored: WorkItem): boolean {
    if (operation.kind === 'add') {
      return false;
    }
    const { lastSeen } = operation;
    return operation.kind === 'estimate'
      ? isSameEstimate(restored.estimate, lastSeen.estimate)
      : restored.name === lastSeen.name && restored.description === lastSeen.description;
  }

  protected override isDeletedWith(entry: DeletedEntry, key: string): boolean {
    return entry.subtree.some((item) => item.id === key);
  }

  protected failPlaced(failed: WorkItemOperation, error: unknown) {
    const { kind, key } = failed;
    if (failed.kind === 'assign' || failed.kind === 'restoreModules') {
      void this.failModules(failed, error);
      return;
    }
    const { items } = this.view();
    const name = `“${items.find((item) => item.id === key)?.name ?? 'The item'}”`;
    if (kind === 'duplicate') {
      // Names typed for the copy have no row any more; they stay as items to save again
      this.set({
        operations: this.state.operations.map((operation) =>
          isTyped(operation) && operation.kind !== 'add' && this.idOf(operation.key) === undefined && !this.isMadeHere(operation.key)
            ? { ...operation, state: 'failed', failure: { reason: 'missing', message: 'The copy could not be made.' } }
            : operation,
        ),
      });
    }
    // An undo of a move that found no place restores nothing
    this.set({ operations: this.state.operations.filter((operation) => operation.kind !== 'restoreModules' || operation.afterMove !== failed.id) });
    this.options.notify({
      tone: 'error',
      title: `${name} was not ${kind === 'move' ? 'moved' : 'duplicated'}`,
      description: error instanceof OutcomeUnknownError ? `${noAnswerMessage} Try again.` : isNotFound(error) ? 'It no longer exists, or its place is gone.' : refusalMessage(error),
    });
  }

  private async failModules(operation: AssignOperation | RestoreModulesOperation, error: unknown) {
    const code = error instanceof ApiError ? error.code : undefined;
    const nameOf = (id: string) => this.view().items.find((item) => item.id === id)?.name;
    const name = nameOf(operation.key) ?? 'The item';
    if (code === 'ModuleNotFound') {
      this.modules?.reload();
    }
    if (code === 'WorkItemFollowsModule') {
      // Only the latest list tells which item it follows
      await this.refresh().catch(() => undefined);
    }
    const from = modulesOfWorkItems(this.view().items).get(operation.key)?.from;
    const source = code === 'WorkItemFollowsModule' && from ? nameOf(from) : undefined;
    const description =
      error instanceof OutcomeUnknownError
        ? `${noAnswerMessage} Try again.`
        : isNotFound(error)
          ? 'It no longer exists.'
          : source === undefined
            ? refusalMessage(error)
            : followsMessage(source);

    if (operation.kind === 'assign' && operation.addedModule !== undefined) {
      const { key, moduleId, addedModule } = operation;
      this.options.notify({ tone: 'error', title: addedOnlyMessage(addedModule), description, retry: () => this.assign(key, moduleId, addedModule) });
      return;
    }
    const title = operation.kind === 'assign' ? `The module of “${name}” was not changed` : 'The former modules were not restored';
    this.options.notify({ tone: 'error', title, description });
  }

  /** Whether an operation still on its way will create the item */
  private isMadeHere(key: string): boolean {
    return this.state.operations.some(
      (operation) =>
        (operation.kind === 'add' && operation.key === key) ||
        (operation.kind === 'duplicate' && [...operation.copyKeys.values()].includes(key)) ||
        operation.kind === 'restore',
    );
  }
}

const withoutItems = (items: readonly WorkItem[], removed: readonly WorkItem[]) =>
  items.filter((item) => !removed.some((other) => other.id === item.id));

/** The stored list by keys, with the changes on their way applied */
export function viewWorkItems(
  storedItems: readonly WorkItem[],
  { operations, deletes, keysById }: Pick<WorkItemQueueState, 'operations' | 'deletes' | 'keysById'>,
): PendingView {
  const keyOf = (id: string) => keysById.get(id) ?? id;
  const byKeys =
    keysById.size === 0
      ? storedItems
      : storedItems.map((item) => {
          const id = keyOf(item.id);
          const parentWorkItemId = item.parentWorkItemId && keyOf(item.parentWorkItemId);
          return id === item.id && parentWorkItemId === item.parentWorkItemId ? item : { ...item, id, parentWorkItemId };
        });
  return applyOperations(byKeys, operations, deletes);
}

/** The ids of everything above an item, to expand before showing it */
export const rowsToExpand = (items: readonly WorkItem[], key: string): string[] => {
  const item = items.find((candidate) => candidate.id === key);
  return item ? [item.areaId, ...ancestorsOf(items, key)] : [];
};
