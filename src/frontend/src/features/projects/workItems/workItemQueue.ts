import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError, repeatDelays, repeatUntilAnswered } from '@/lib/api/idempotency';
import { isSessionUsable, SessionEndedError, subscribeToSession } from '@/lib/api/sessionHold';
import { toEstimate, type DeletedWorkItems, type WorkItem } from '../api';
import {
  sendAdd,
  sendDelete,
  sendDescribe,
  sendDuplicate,
  sendEstimate,
  sendMove,
  sendRename,
  sendRestore,
  type AddWorkItemBody,
  type DescribeWorkItemBody,
  type EstimateWorkItemBody,
  type MoveWorkItemBody,
  type RenameWorkItemBody,
  type RestoreWorkItemsBody,
} from '../api/workItemRequests';
import { estimateOf, isSameEstimate, isSameTexts, readEstimate, toEstimateTexts, type EstimateTexts } from '../estimation/estimate';
import { describeDeleted, withDeletedSiblings } from './deletedWorkItems';
import {
  applyOperations,
  fieldOf,
  isTyped,
  type ChangeFailure,
  type DeletedEntry,
  type DescribeOperation,
  type EstimateOperation,
  type PendingView,
  type RenameOperation,
  type RestoreOperation,
  type TypedOperation,
  type WorkItemField,
  type WorkItemOperation,
} from './pendingWorkItems';
import { isBranchMessage, noAnswerMessage, refusalMessage } from './workItemMessages';
import { ancestorsOf, editWorkItem, moveWorkItem, previousSiblingsOf, removeWorkItem, subtreeOf, type WorkItemPlace } from './workItemTree';

type EditOperation = RenameOperation | DescribeOperation | EstimateOperation;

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

/** A row the page should show and focus */
export interface RevealRequest {
  key: string;
  target: 'handle' | 'name';
  /** Rises with every request, so the same row can be asked for twice */
  sequence: number;
}

/** A short message about a finished or failed action */
export interface WorkItemNotice {
  tone: 'success' | 'error';
  title: string;
  description?: string;
  /** Offers "Undo" for ten seconds */
  undo?: () => void;
}

export interface WorkItemQueueState {
  operations: readonly WorkItemOperation[];
  /** Oldest first */
  deletes: readonly DeletedEntry[];
  drafts: ReadonlyMap<string, WorkItemDraft>;
  /** The project was deleted, or the person is no longer a member */
  isProjectGone: boolean;
  reveal?: RevealRequest;
  /** The key of each stored item made or restored here, by its current or former id */
  keysById: ReadonlyMap<string, string>;
}

/** How the queue reaches the stored list and the person */
export interface WorkItemQueueOptions {
  projectId: string;
  /** The list as last answered by the server, with its ids */
  read: () => readonly WorkItem[];
  write: (items: readonly WorkItem[]) => void;
  /** Fetches the list again. Rejects with a 404 when the project is gone */
  refetch: () => Promise<readonly WorkItem[]>;
  /** Stops a running fetch, whose older list would undo a change on screen */
  cancelRefetch: () => Promise<void>;
  notify: (notice: WorkItemNotice) => void;
  /** Waiting times before repeats, for tests */
  delays?: readonly number[];
}

const isSameDraft = (a: WorkItemDraft, b: WorkItemDraft) =>
  a.kind === 'estimate' ? b.kind === 'estimate' && isSameTexts(a.texts, b.texts) : b.kind !== 'estimate' && a.text === b.text;

const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/**
 * Stores the changes of one project's work items in the order they were made, one request at a time.
 * Every change shows at once. A change with typed text stays until it is stored or discarded;
 * any other change that fails is taken back with a message.
 */
export class WorkItemQueue {
  private state: WorkItemQueueState = {
    operations: [],
    deletes: [],
    drafts: new Map(),
    isProjectGone: false,
    keysById: new Map(),
  };
  private readonly listeners = new Set<() => void>();
  private readonly options: WorkItemQueueOptions;
  /** The current server id by key, where they differ */
  private readonly idsByKey = new Map<string, string>();
  /** Which version followed which through this page's own changes, so they do not conflict with each other */
  private readonly nextVersions = new Map<string, string>();
  private isRunning = false;
  private sequence = 0;

  constructor(options: WorkItemQueueOptions) {
    this.options = options;
  }

  /** Starts listening to the session; returns how to stop */
  connect(): () => void {
    return subscribeToSession(() => {
      if (isSessionUsable()) {
        void this.run();
      }
    });
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = (): WorkItemQueueState => this.state;

  /** The items on screen, by keys */
  view(): PendingView {
    return viewWorkItems(this.options.read(), this.state);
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
    this.changeText('rename', key, baseVersion, (base) => ({ ...base, kind: 'rename', name }));
  }

  describe(key: string, description: string, baseVersion?: string) {
    this.changeText('describe', key, baseVersion, (base) => ({ ...base, kind: 'describe', description }));
  }

  /** Stores the typed numbers, which must form an estimate or all be empty. `baseVersion` is the version of the estimate shown when the person started */
  estimate(key: string, texts: EstimateTexts, baseVersion?: string) {
    this.changeText('estimate', key, baseVersion, (base) => ({ ...base, kind: 'estimate', texts }));
  }

  /** Moves an item with its subtree. Without a message: a move loses nothing, and reordering makes many of them */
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
    this.options.notify({ tone: 'success', title: `Duplicated "${subtree[0].name}"` });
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
    const isParked = (operation: WorkItemOperation): operation is TypedOperation =>
      isTyped(operation) && operation.state === 'failed' && keys.has(operation.key);

    const id = createIdempotencyKey();
    const { areaId, parentWorkItemId } = subtree[0];
    const place = { areaId, parentWorkItemId };
    const entry: DeletedEntry = {
      id,
      key,
      title: describeDeleted(subtree),
      place,
      // An undo gives the items new versions
      subtree: subtree.map((item) => ({ ...item, version: '', estimateVersion: '' })),
      previousKeys: this.withDeleted(key, place, previousSiblingsOf(items, key)),
      state: 'ready',
      // What could not be saved leaves with its row and comes back with it
      typed: [...this.state.operations.filter(isParked), ...this.openEstimatesOf(keys)],
    };
    this.set({
      deletes: [...this.state.deletes, entry],
      operations: this.state.operations.filter((operation) => !isParked(operation)),
      drafts: new Map([...this.state.drafts].filter(([, draft]) => !keys.has(draft.key))),
    });
    this.push({ kind: 'remove', id, key, state: 'waiting' });
    this.options.notify({ tone: 'success', title: `Deleted ${entry.title}`, undo: () => this.undoDelete(id) });
  }

  /** Numbers in open inputs of these items, which cannot be stored as they are, as failed changes */
  private openEstimatesOf(keys: ReadonlySet<string>): TypedOperation[] {
    return [...this.state.drafts.values()].flatMap((draft) => {
      const reading = draft.kind === 'estimate' && keys.has(draft.key) ? readEstimate(draft.texts, null) : undefined;
      const operation = reading && 'message' in reading ? this.failedFrom(draft, { reason: 'refused', message: reading.message }) : undefined;
      return operation ? [operation] : [];
    });
  }

  /** Restores a delete of this visit, also while the delete is still being sent */
  undoDelete(deletedId: string) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (entry?.state !== 'ready') {
      return;
    }
    this.replaceDelete({ ...entry, state: 'restoring' });
    this.push({
      kind: 'restore',
      id: entry.restore?.id ?? createIdempotencyKey(),
      request: entry.restore?.request,
      key: entry.key,
      deletedId,
      state: 'waiting',
    });
    this.reveal(entry.key, 'handle');
  }

  /** Tries a failed change of an item again, with the same content */
  retry(key: string, field: WorkItemField) {
    this.failedOf(key, field).forEach((operation) => {
      const reading = operation.kind === 'estimate' ? readEstimate(operation.texts, null) : undefined;
      if (reading && 'message' in reading) {
        // Numbers of an item that got children while they were typed, and is a leaf again
        this.replace({ ...operation, failure: { reason: 'refused', message: reading.message } });
      } else {
        this.replace({ ...operation, state: 'waiting', failure: undefined });
      }
    });
    void this.run();
  }

  /** Drops what could not be saved. A new item that was never stored leaves with it */
  discard(key: string, field: WorkItemField) {
    const failed = this.failedOf(key, field);
    const isUnstored = failed.some((operation) => operation.kind === 'add');
    this.set({
      operations: this.state.operations.filter((operation) => !failed.includes(operation as TypedOperation) && !(isUnstored && operation.key === key)),
    });
    if (failed.some((operation) => operation.request !== undefined)) {
      // It may be stored after all
      void this.refresh().catch(() => undefined);
    }
    void this.run();
  }

  /** Drops every failed change, after the person chose to leave without them */
  discardFailed() {
    this.set({ operations: this.state.operations.filter((operation) => operation.state !== 'failed'), drafts: new Map() });
  }

  /** Replaces a refused change with the item as stored now. Rejects when the list cannot be fetched */
  async loadLatest(key: string, field: WorkItemField) {
    await this.refresh();
    this.discard(key, field);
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
    this.reveal(newKey, 'handle');
  }

  /** Remembers the content of an open input, `undefined` once it is stored or dropped */
  setDraft(id: string, draft: WorkItemDraft | undefined) {
    const current = this.state.drafts.get(id);
    if (current === draft || (current && draft && isSameDraft(current, draft))) {
      return;
    }
    const drafts = new Map(this.state.drafts);
    if (draft) {
      drafts.set(id, draft);
    } else {
      drafts.delete(id);
    }
    this.set({ drafts });
  }

  /**
   * Call when the stored list or the areas changed from outside. What was typed for an item that is gone, or an estimate of one that
   * has children now, becomes a failed change, so it stays on screen although its input closes; a delete whose outcome was unknown is looked up.
   */
  reconcile(areaIds?: ReadonlySet<string>) {
    const ids = new Set(this.options.read().map((item) => this.keyOf(item.id)));

    for (const entry of this.state.deletes.filter(({ state }) => state === 'unresolved')) {
      const again = this.state.deletes.find((other) => other.id !== entry.id && other.key === entry.key);
      if (again && !again.copy) {
        // The person deleted it again; that answer tells which of the two was stored
        continue;
      }
      if (again || ids.has(entry.key)) {
        this.dropDelete(entry.id);
      } else {
        // It was stored: repeating it with its key returns the copy for the undo
        this.replaceDelete({ ...entry, state: 'ready' });
        this.push({ kind: 'remove', id: entry.id, key: entry.key, state: 'waiting', request: entry.removeRequest });
      }
    }

    this.closeDrafts(areaIds);
  }

  /** Keeps what was typed in inputs that must close, as failed changes */
  private closeDrafts(areaIds?: ReadonlySet<string>) {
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
      this.setDraft(id, undefined);
      const operation = this.failedFrom(draft, present.has(key) ? branchFailure : goneFailure);
      if (operation) {
        this.set({ operations: [...this.state.operations, operation] });
      }
    }
  }

  /** The content of an input that must close as a failed change, `undefined` when there is nothing to keep */
  private failedFrom(draft: WorkItemDraft, failure: ChangeFailure): TypedOperation | undefined {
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

  /** Remembers an item that is being edited, in case someone else deletes it meanwhile */
  readonly lastSeen = new Map<string, WorkItem>();

  /** Nothing typed or changed here is waiting to be stored */
  get isSettled(): boolean {
    return this.state.operations.length === 0 && this.state.drafts.size === 0;
  }

  /** Something the person typed is not stored. Other changes are finished in the background, also after leaving the section */
  get hasUnsavedText(): boolean {
    return this.state.drafts.size > 0 || this.state.operations.some(isTyped);
  }

  /** Waits for typed text to be stored, at most `timeout` milliseconds. Resolves with whether it is */
  settle(timeout: number): Promise<boolean> {
    // Failed changes, and those that wait for them, will not go on by themselves
    const isStuck = () => !this.state.operations.some(({ state }) => state === 'sending') && this.next() === undefined;
    const isDone = () => !this.hasUnsavedText || !isSessionUsable() || this.state.isProjectGone || isStuck();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        unsubscribe();
        resolve(!this.hasUnsavedText);
      };
      const timer = setTimeout(finish, timeout);
      const unsubscribe = this.subscribe(() => {
        if (isDone()) {
          finish();
        }
      });
      if (isDone()) {
        finish();
      }
    });
  }

  /** The project was found to be gone by another request */
  markProjectGone() {
    if (!this.state.isProjectGone) {
      this.set({ isProjectGone: true });
    }
  }

  /** Fetches the list again. Rejects when that fails, except that a missing project is remembered */
  async refresh(): Promise<readonly WorkItem[]> {
    try {
      const items = await this.options.refetch();
      this.reconcile();
      return items;
    } catch (error) {
      if (isNotFound(error)) {
        this.markProjectGone();
      }
      throw error;
    }
  }

  // ---- Keys and ids

  keyOf(id: string): string {
    return this.state.keysById.get(id) ?? id;
  }

  /** The server's id of an item, `undefined` while it is not stored */
  idOf(key: string): string | undefined {
    return this.idsByKey.get(key) ?? (this.options.read().some((item) => item.id === key) ? key : undefined);
  }

  private link(id: string, key: string) {
    this.idsByKey.set(key, id);
    this.set({ keysById: new Map(this.state.keysById).set(id, key) });
  }

  // ---- Pending operations

  private set(change: Partial<WorkItemQueueState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private push(operation: WorkItemOperation) {
    this.set({ operations: [...this.state.operations, operation] });
    if (operation.kind === 'add' || operation.kind === 'move') {
      // The new parent may have open numbers, whose inputs close now
      this.closeDrafts();
    }
    void this.run();
  }

  private pushMove(key: string, place: WorkItemPlace, afterKeys: readonly string[]) {
    this.push({ kind: 'move', id: createIdempotencyKey(), key, state: 'waiting', place, afterKeys });
  }

  private replace(operation: WorkItemOperation) {
    this.set({ operations: this.state.operations.map((other) => (other.id === operation.id ? operation : other)) });
  }

  private drop(operation: WorkItemOperation) {
    this.set({ operations: this.state.operations.filter((other) => other.id !== operation.id) });
  }

  private replaceDelete(entry: DeletedEntry) {
    this.set({ deletes: this.state.deletes.map((other) => (other.id === entry.id ? entry : other)) });
  }

  private dropDelete(id: string) {
    this.set({ deletes: this.state.deletes.filter((entry) => entry.id !== id) });
  }

  private reveal(key: string, target: RevealRequest['target']) {
    this.set({ reveal: { key, target, sequence: ++this.sequence } });
  }

  private failedOf(key: string, field: WorkItemField): TypedOperation[] {
    return this.state.operations.filter(
      (operation): operation is TypedOperation =>
        isTyped(operation) && operation.key === key && operation.state === 'failed' && fieldOf(operation) === field,
    );
  }

  /** The newest content replaces one that was not sent yet, and follows one that may be stored already */
  private changeText(
    kind: EditOperation['kind'],
    key: string,
    baseVersion: string | undefined,
    create: (base: Omit<RenameOperation, 'kind' | 'name'>) => EditOperation,
  ) {
    const earlier = this.state.operations.filter((operation): operation is EditOperation => operation.key === key && operation.kind === kind).pop();
    if (earlier && earlier.request === undefined) {
      this.replace({ ...create(earlier), state: 'waiting', failure: undefined });
      void this.run();
      return;
    }

    const lastSeen = this.view().items.find((item) => item.id === key) ?? this.lastSeen.get(key);
    if (!lastSeen) {
      return;
    }
    // A failed one goes first again, unchanged, because it may be stored
    const field = kind === 'rename' ? 'name' : kind === 'describe' ? 'description' : 'estimate';
    this.failedOf(key, field).forEach((operation) => this.replace({ ...operation, state: 'waiting', failure: undefined }));
    const seenVersion = baseVersion || (kind === 'estimate' ? lastSeen.estimateVersion : lastSeen.version) || undefined;
    this.push(create({ id: createIdempotencyKey(), key, state: 'waiting', baseVersion: earlier?.baseVersion ?? seenVersion, lastSeen }));
  }

  private withDeleted(key: string, { areaId, parentWorkItemId }: WorkItemPlace, previousSiblingIds: readonly string[]): string[] {
    const earlier = this.state.deletes
      .filter((entry) => entry.key !== key && entry.state !== 'unresolved')
      .map((entry) => ({ id: entry.key, ...entry.place, previousSiblingIds: entry.previousKeys }));
    return withDeletedSiblings({ id: key, areaId, parentWorkItemId, previousSiblingIds }, earlier);
  }

  // ---- Sending

  /** The next operation that waits for no earlier change of the same item. Refused text holds nothing back, unless the item itself is missing */
  private next(): WorkItemOperation | undefined {
    const blocked = new Set<string>();
    for (const operation of this.state.operations) {
      if (operation.state === 'waiting' && !blocked.has(operation.key)) {
        return operation;
      }
      if (operation.state !== 'failed' || operation.kind === 'add') {
        blocked.add(operation.key);
      }
    }
    return undefined;
  }

  private async run() {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    let hasSent = false;
    try {
      while (this.next() && isSessionUsable() && !this.state.isProjectGone) {
        await this.options.cancelRefetch();
        // Chosen only now, because the person may have changed or discarded it while the fetch was stopping
        const operation = this.next();
        if (operation) {
          await this.send(operation);
          hasSent = true;
        }
      }
    } finally {
      this.isRunning = false;
    }
    // Everything is answered: fetch what other members changed meanwhile, and correct any drift
    if (hasSent && !this.next() && isSessionUsable() && !this.state.isProjectGone) {
      await this.refresh().catch(() => undefined);
    }
  }

  private async send(waiting: WorkItemOperation) {
    const request = waiting.request ?? this.requestFor(waiting);
    if (request === undefined) {
      await this.fail(waiting, new ApiError(404));
      return;
    }
    const operation: WorkItemOperation = { ...waiting, state: 'sending', request };
    this.replace(operation);

    try {
      await repeatUntilAnswered(() => this.request(operation), this.options.delays ?? repeatDelays);
      this.drop(operation);
    } catch (error) {
      if (error instanceof SessionEndedError) {
        // Not decided: it waits, unchanged, for the same person
        this.replace({ ...operation, state: 'waiting' });
        return;
      }
      await this.fail(operation, error);
    }
  }

  /** The request with the server's ids and the current versions, `undefined` when something it needs is gone */
  private requestFor(operation: WorkItemOperation): unknown {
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
      default:
        return { itemId };
    }
  }

  private restoreRequestFor({ deletedId }: RestoreOperation): RestoreWorkItemsBody | undefined {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry?.copy) {
      return undefined;
    }
    const { areaId, parentWorkItemId, items } = entry.copy;
    return {
      areaId,
      // The parent may have been deleted and restored since, with a new id
      parentWorkItemId: parentWorkItemId === null ? null : (this.idOf(this.keyOf(parentWorkItemId)) ?? parentWorkItemId),
      previousSiblingIds: entry.previousKeys.map((key) => this.idOf(key)).filter((id) => id !== undefined),
      items,
    };
  }

  /** The newest version made by this page's own changes from the one the person saw */
  private currentVersion(version: string | undefined): string | undefined {
    let current = version;
    for (let next = current && this.nextVersions.get(current); next; next = this.nextVersions.get(next)) {
      current = next;
    }
    return current;
  }

  /** Applies an answer to the stored list. A fetch still running may hold an older list, so it is stopped first */
  private async store(update: (items: readonly WorkItem[]) => readonly WorkItem[]) {
    await this.options.cancelRefetch();
    this.options.write(update(this.options.read()));
  }

  /** Sends one operation and applies its answer to the stored list */
  private async request(operation: WorkItemOperation) {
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
        if (item.version !== body.version) {
          this.nextVersions.set(body.version, item.version);
        }
        // The estimate has a version of its own, and the answer may be older than a change of it
        await this.store((items) => editWorkItem(items, itemId, { name: item.name, description: item.description, version: item.version }));
        break;
      }
      case 'estimate': {
        const { itemId, body } = request as { itemId: string; body: EstimateWorkItemBody };
        const { estimate, estimateVersion } = await sendEstimate(projectId, id, itemId, body);
        if (estimateVersion !== body.version) {
          this.nextVersions.set(body.version, estimateVersion);
        }
        await this.store((items) => editWorkItem(items, itemId, { estimate, estimateVersion }));
        break;
      }
      case 'move': {
        const { itemId, body } = request as { itemId: string; body: MoveWorkItemBody };
        await sendMove(projectId, id, itemId, body);
        await this.store((items) => moveWorkItem(items, itemId, body, body.afterItemId));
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
    const { items, newIds, atTopLevel } = await sendRestore(projectId, id, body);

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

    this.set({
      deletes: this.state.deletes.filter((candidate) => candidate.id !== deletedId),
      // Unsaved text of the restored items is back with them
      operations: [...this.state.operations, ...(entry?.typed ?? []).map((operation) => this.basedOnRestored(operation, items))],
    });
    this.options.notify({
      tone: 'success',
      title: `Restored ${entry?.title ?? 'the item'}`,
      description: atTopLevel ? 'Its former parent is gone or too deep, so it is now at the end of the top level of its area.' : undefined,
    });
  }

  /**
   * A restored item has new versions, so a change typed before its delete would conflict with nothing but the undo.
   * It counts as based on the restored item, unless that has content the person had not seen.
   */
  private basedOnRestored(operation: TypedOperation, restored: readonly WorkItem[]): TypedOperation {
    const item = restored.find(({ id }) => this.keyOf(id) === operation.key);
    if (operation.kind === 'add' || !item) {
      return operation;
    }
    const { lastSeen } = operation;
    const isSeen =
      operation.kind === 'estimate'
        ? isSameEstimate(item.estimate, lastSeen.estimate)
        : item.name === lastSeen.name && item.description === lastSeen.description;
    // A new request, because the former one names the deleted item
    const renewed = { ...operation, id: createIdempotencyKey(), request: undefined };
    return isSeen ? { ...renewed, baseVersion: undefined } : renewed;
  }

  /** Keeps typed text with the reason; takes back any other change and says why */
  private async fail(operation: WorkItemOperation, error: unknown) {
    const isUnknown = error instanceof OutcomeUnknownError;

    if (isTyped(operation)) {
      const failure = failureFor(error);
      // A refused request was not stored, so its content may change
      const failed: TypedOperation = { ...operation, state: 'failed', failure, request: isUnknown ? operation.request : undefined };
      const owner = this.state.deletes.find((entry) => entry.state !== 'unresolved' && entry.subtree.some((item) => item.id === operation.key));
      if (owner) {
        // Its row was deleted here meanwhile
        this.drop(operation);
        this.replaceDelete({ ...owner, typed: [...owner.typed, failed] });
      } else {
        this.replace(failed);
        this.options.notify({ tone: 'error', title: 'Not saved', description: failure.message });
      }
      if (!isUnknown) {
        await this.refresh().catch(() => undefined);
      }
      return;
    }

    this.drop(operation);
    if (operation.kind === 'remove') {
      this.failRemove(operation, error);
    } else if (operation.kind === 'restore') {
      this.failRestore(operation, error);
    } else {
      this.failPlaced(operation.kind, operation, error);
    }
    await this.refresh().catch(() => undefined);
  }

  private failRemove({ id: deletedId, request }: WorkItemOperation, error: unknown) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry) {
      return;
    }
    // An undo that waited for this delete has nothing left to do
    const operations = this.state.operations.filter((operation) => !(operation.kind === 'restore' && operation.deletedId === deletedId));
    this.set({ operations: isNotFound(error) ? operations : [...operations, ...entry.typed] });

    if (error instanceof OutcomeUnknownError) {
      this.replaceDelete({ ...entry, state: 'unresolved', typed: [], removeRequest: request });
      this.options.notify({ tone: 'error', title: `${entry.title} may not be deleted`, description: `${noAnswerMessage} Try again.` });
      return;
    }
    this.dropDelete(deletedId);
    this.options.notify(
      isNotFound(error)
        ? { tone: 'error', title: `${entry.title} was already deleted by someone else` }
        : { tone: 'error', title: `${entry.title} was not deleted`, description: refusalMessage(error) },
    );
  }

  private failRestore({ id, deletedId, request }: RestoreOperation, error: unknown) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry) {
      return;
    }
    const isUnknown = error instanceof OutcomeUnknownError;
    this.replaceDelete({ ...entry, state: 'ready', restore: isUnknown ? { id, request } : undefined });
    this.options.notify({
      tone: 'error',
      title: `${entry.title} was not restored`,
      description: isUnknown
        ? `${noAnswerMessage} Try again with "Undo".`
        : isNotFound(error)
          ? 'Its area no longer exists.'
          : `${refusalMessage(error)} You can try again with "Undo".`,
    });
  }

  private failPlaced(kind: 'move' | 'duplicate', { key }: WorkItemOperation, error: unknown) {
    const { items } = this.view();
    const name = `"${items.find((item) => item.id === key)?.name ?? 'The item'}"`;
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
    this.options.notify({
      tone: 'error',
      title: `${name} was not ${kind === 'move' ? 'moved' : 'duplicated'}`,
      description: error instanceof OutcomeUnknownError ? `${noAnswerMessage} Try again.` : isNotFound(error) ? 'It no longer exists, or its place is gone.' : refusalMessage(error),
    });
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

const goneFailure: ChangeFailure = { reason: 'missing', message: 'This item was deleted by someone else.' };

const branchFailure: ChangeFailure = { reason: 'refused', message: isBranchMessage };

const changedCodes: readonly (string | undefined)[] = ['WorkItemChanged', 'WorkItemEstimateChanged'];

function failureFor(error: unknown): ChangeFailure {
  if (error instanceof OutcomeUnknownError) {
    return { reason: 'unknown', message: noAnswerMessage };
  }
  if (isNotFound(error)) {
    return goneFailure;
  }
  const reason = error instanceof ApiError && changedCodes.includes(error.code) ? 'changed' : 'refused';
  return { reason, message: refusalMessage(error) };
}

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
