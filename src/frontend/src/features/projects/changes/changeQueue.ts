import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError, repeatDelays, repeatUntilAnswered } from '@/lib/api/idempotency';
import { isSessionUsable, SessionEndedError, subscribeToSession } from '@/lib/api/sessionHold';
import type { ChangeFailure, PendingDelete, PendingEdit, PendingOperation, RemoveOperation, RestoreOperation } from './pendingChange';

/** What an open input holds that is not handed to the queue yet */
export interface PendingDraft {
  kind: string;
  /** The edited row, or the key a new one will get */
  key: string;
  baseVersion?: string;
}

/** The types one kind of queue works with */
export interface QueueTypes {
  item: { id: string };
  /** All operations. Every queue has the kinds `add`, `remove` and `restore` */
  operation: PendingOperation;
  /** The operations that carry what the person typed, which are never dropped silently */
  typed: PendingOperation;
  /** What a person can type for one row, each stored and refused on its own */
  field: string;
  draft: PendingDraft;
  deleted: PendingDelete;
  /** The part of a row that gets the focus */
  target: string;
}

/** A row the page should show and focus */
export interface RevealRequest<Target extends string = string> {
  key: string;
  target: Target | 'handle';
  /** Rises with every request, so the same row can be asked for twice */
  sequence: number;
}

/** A short message about a finished or failed action */
export interface QueueNotice {
  tone: 'success' | 'error';
  title: string;
  description?: string;
  /** Offers "Undo" for ten seconds */
  undo?: () => void;
  /** Offers "Try again" */
  retry?: () => void;
  /** Closes the message that was shown before with the same key */
  key?: string;
}

export interface ChangeQueueState<T extends QueueTypes> {
  operations: readonly T['operation'][];
  /** Oldest first */
  deletes: readonly T['deleted'][];
  drafts: ReadonlyMap<string, T['draft']>;
  /** The project was deleted, or the person is no longer a member */
  isProjectGone: boolean;
  reveal?: RevealRequest<T['target']>;
  /** The key of each stored row made or restored here, by its current or former id */
  keysById: ReadonlyMap<string, string>;
}

/** How a queue reaches the stored list and the person */
export interface ChangeQueueOptions<Item> {
  projectId: string;
  /** The list as last answered by the server, with its ids */
  read: () => readonly Item[];
  write: (items: readonly Item[]) => void;
  /** Fetches the list again. Rejects with a 404 when the project is gone */
  refetch: () => Promise<readonly Item[]>;
  /** Stops a running fetch, whose older list would undo a change on screen */
  cancelRefetch: () => Promise<void>;
  notify: (notice: QueueNotice) => void;
  /** Waiting times before repeats, for tests */
  delays?: readonly number[];
}

/** The words of a queue for what can go wrong */
export interface QueueTexts {
  /** What was edited is gone */
  gone: string;
  /** Why an undo found no place, although the project exists */
  restorePlaceGone: string;
  /** The codes of a refusal because someone else changed the content */
  changedCodes: readonly string[];
  /** Why a change was refused */
  refusal: (error: unknown) => string;
}

/** A list whose rows link to the rows of another one */
export interface LinkingList {
  /** The id a row has now. An undo gave it a new one */
  currentIdOf: (id: string) => string;
  /** Fetches the list again, because a delete removes links and an undo brings them back */
  reload: () => void;
}

/** The modules of the project, which the entries of a list can have */
export interface ModuleLookup {
  /** `undefined` while the modules are not known, or when it is gone */
  nameOf: (moduleId: string) => string | undefined;
  /** Fetches the modules again, after one turned out to be gone */
  reload: () => void;
}

/** What was added could not be stored, or was discarded before */
export class NotStoredError extends Error {
  override name = 'NotStoredError';
}

export const noAnswerMessage = 'The server gave no clear answer.';

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/** The same operation with other values. Its type stays, because only what all operations have changes */
const changed = <Operation extends PendingOperation>(operation: Operation, change: Partial<Omit<PendingOperation, 'kind'>>): Operation => ({
  ...operation,
  ...change,
});

/**
 * Stores the changes of one list of a project in the order they were made, one request at a time.
 * Every change shows at once. A change with typed text stays until it is stored or discarded;
 * any other change that fails is taken back with a message.
 *
 * This class knows how changes wait, repeat, fail and are undone. Its subclasses know what the changes are.
 */
export abstract class ChangeQueue<T extends QueueTypes> {
  protected state: ChangeQueueState<T> = {
    operations: [],
    deletes: [],
    drafts: new Map(),
    isProjectGone: false,
    keysById: new Map(),
  };
  private readonly listeners = new Set<() => void>();
  protected readonly options: ChangeQueueOptions<T['item']>;
  /** The current server id by key, where they differ */
  private readonly idsByKey = new Map<string, string>();
  /** Which version followed which through this page's own changes, so they do not conflict with each other */
  private readonly nextVersions = new Map<string, string>();
  private isRunning = false;
  private sequence = 0;

  /** Set by the provider that knows both lists */
  linkedFrom?: LinkingList;
  /** Set by the provider that knows the modules */
  modules?: ModuleLookup;

  constructor(options: ChangeQueueOptions<T['item']>) {
    this.options = options;
  }

  // ---- What a subclass knows

  protected abstract readonly texts: QueueTexts;

  /** The rows on screen, by keys */
  abstract view(): { items: readonly T['item'][] };

  protected abstract isTyped(operation: T['operation']): operation is T['typed'];

  /** What a typed operation changes; a new row starts with its main text */
  protected abstract fieldOf(operation: T['typed']): T['field'];

  /** The version a change of this field is checked against */
  protected abstract versionOf(item: T['item'], field: T['field']): string;

  protected abstract isSameDraft(a: T['draft'], b: T['draft']): boolean;

  /** Keeps what was typed in inputs that must close, as failed changes */
  protected abstract closeDrafts(): void;

  /** The content of an input that must close as a failed change, `undefined` when there is nothing to keep */
  protected abstract failedFrom(draft: T['draft'], failure: ChangeFailure): T['typed'] | undefined;

  /** The request with the server's ids and the current versions, `undefined` when something it needs is gone */
  protected abstract requestFor(operation: T['operation']): unknown;

  /** Sends one operation and applies its answer to the stored list */
  protected abstract request(operation: T['operation']): Promise<void>;

  /** Whether the restored row has the content a change typed before its delete was based on */
  protected abstract isSeen(operation: T['typed'], restored: T['item']): boolean;

  /** Says that a change without typed text was taken back */
  protected abstract failPlaced(operation: T['operation'], error: unknown): void;

  /** The rows an operation concerns */
  protected keysOf(operation: T['operation']): readonly string[] {
    return [operation.key];
  }

  /** Whether a delete took a row with it */
  protected isDeletedWith(entry: T['deleted'], key: string): boolean {
    return entry.key === key;
  }

  /** A failed change that is tried again, with the same content */
  protected retried(operation: T['typed']): T['typed'] {
    return changed(operation, { state: 'waiting', failure: undefined });
  }

  /** What stays of a change with typed text that was not stored */
  protected keptAfter(operation: T['typed'], failure: ChangeFailure): T['typed'][] {
    // A refused request was not stored, so its content may change
    return [changed(operation, { state: 'failed', failure, request: failure.reason === 'unknown' ? operation.request : undefined })];
  }

  // ---- Listening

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

  readonly getState = (): ChangeQueueState<T> => this.state;

  // ---- Changes, called by the page

  /** Restores a delete of this visit, also while the delete is still being sent */
  undoDelete(deletedId: string) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (entry?.state !== 'ready') {
      return;
    }
    this.replaceDelete({ ...entry, state: 'restoring' });
    const undo: RestoreOperation = {
      kind: 'restore',
      id: entry.restore?.id ?? createIdempotencyKey(),
      request: entry.restore?.request,
      key: entry.key,
      deletedId,
      state: 'waiting',
    };
    this.push(undo as T['operation']);
    this.reveal(entry.key, 'handle');
  }

  /** Tries a failed change of a row again, with the same content */
  retry(key: string, field: T['field']) {
    this.failedOf(key, field).forEach((operation) => this.replace(this.retried(operation)));
    void this.run();
  }

  /** Drops what could not be saved. A new row that was never stored leaves with it */
  discard(key: string, field: T['field']) {
    const failed = this.failedOf(key, field);
    const unstored = new Set(failed.filter((operation) => operation.kind === 'add').flatMap((operation) => this.keysOf(operation)));
    this.set({
      operations: this.state.operations.filter((operation) => !failed.includes(operation) && !unstored.has(operation.key)),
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

  /** Replaces a refused change with the content as stored now. Rejects when the list cannot be fetched */
  async loadLatest(key: string, field: T['field']) {
    await this.refresh();
    this.discard(key, field);
  }

  /** Remembers the content of an open input, `undefined` once it is stored or dropped */
  setDraft(id: string, draft: T['draft'] | undefined) {
    const current = this.state.drafts.get(id);
    if (current === draft || (current && draft && this.isSameDraft(current, draft))) {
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
   * Call when the stored list changed from outside. What was typed for a row that is gone becomes a failed change,
   * so it stays on screen although its input closes; a delete whose outcome was unknown is looked up.
   */
  reconcile() {
    this.resolveDeletes();
    this.closeDrafts();
  }

  protected resolveDeletes() {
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
        this.push({ kind: 'remove', id: entry.id, key: entry.key, state: 'waiting', request: entry.removeRequest } satisfies RemoveOperation);
      }
    }
  }

  /** Remembers a row that is being edited, in case someone else deletes it meanwhile */
  readonly lastSeen = new Map<string, T['item']>();

  /** Nothing typed or changed here is waiting to be stored */
  get isSettled(): boolean {
    return this.state.operations.length === 0 && this.state.drafts.size === 0;
  }

  /** Something the person typed is not stored. Other changes are finished in the background, also after leaving the section */
  get hasUnsavedText(): boolean {
    return this.state.drafts.size > 0 || this.state.operations.some((operation) => this.isTyped(operation));
  }

  /**
   * No change will go on by itself: everything is answered, or what is left has failed, waits for a failed one,
   * or cannot be sent because the session or the project is gone
   */
  get isIdle(): boolean {
    const canGoOn = this.state.operations.some(({ state }) => state === 'sending') || this.next() !== undefined;
    return !canGoOn || !isSessionUsable() || this.state.isProjectGone;
  }

  /** Waits for typed text to be stored, at most `timeout` milliseconds. Resolves with whether it is */
  async settle(timeout: number): Promise<boolean> {
    await this.waitFor(() => !this.hasUnsavedText || this.isIdle, timeout);
    return !this.hasUnsavedText;
  }

  /** Waits for every change that can still be stored, also for moves and deletes. Resolves with whether everything is stored */
  async whenIdle(timeout: number): Promise<boolean> {
    await this.waitFor(() => this.isIdle, timeout);
    return this.isSettled;
  }

  /** Waits until a row made here is stored, and resolves with its id. Rejects with `NotStoredError` when it is refused or discarded (018 research R-11) */
  whenStored(key: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const look = () => {
        const id = this.idOf(key);
        const waiting = this.state.operations.find((operation) => this.keysOf(operation).includes(key));
        if (id === undefined && waiting && waiting.state !== 'failed' && !this.state.isProjectGone) {
          return;
        }
        unsubscribe();
        if (id === undefined) {
          reject(new NotStoredError(waiting?.failure?.message ?? 'It was not stored.'));
        } else {
          resolve(id);
        }
      };
      const unsubscribe = this.subscribe(look);
      look();
    });
  }

  /** Resolves when `isDone` says so, at the latest after `timeout` milliseconds */
  private waitFor(isDone: () => boolean, timeout: number): Promise<void> {
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        unsubscribe();
        resolve();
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
  async refresh(): Promise<readonly T['item'][]> {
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

  /** The server's id of a row, `undefined` while it is not stored */
  idOf(key: string): string | undefined {
    return this.idsByKey.get(key) ?? (this.options.read().some((item) => item.id === key) ? key : undefined);
  }

  /** The id a row has now, for an id from before a delete and an undo. An unknown one stays */
  currentIdOf(id: string): string {
    return this.idOf(this.keyOf(id)) ?? id;
  }

  /** Shows a row that something outside of the list leads to, and focuses its handle. An unknown one does nothing */
  show(id: string) {
    const key = this.keyOf(id);
    if (this.view().items.some((item) => item.id === key)) {
      this.reveal(key, 'handle');
    }
  }

  protected link(id: string, key: string) {
    this.idsByKey.set(key, id);
    this.set({ keysById: new Map(this.state.keysById).set(id, key) });
  }

  // ---- Pending operations

  protected set(change: Partial<ChangeQueueState<T>>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  protected push(operation: T['operation']) {
    this.set({ operations: [...this.state.operations, operation] });
    void this.run();
  }

  protected replace(operation: T['operation']) {
    this.set({ operations: this.state.operations.map((other) => (other.id === operation.id ? operation : other)) });
  }

  protected drop(operation: T['operation']) {
    this.set({ operations: this.state.operations.filter((other) => other.id !== operation.id) });
  }

  protected replaceDelete(entry: T['deleted']) {
    this.set({ deletes: this.state.deletes.map((other) => (other.id === entry.id ? entry : other)) });
  }

  private dropDelete(id: string) {
    this.set({ deletes: this.state.deletes.filter((entry) => entry.id !== id) });
  }

  protected reveal(key: string, target: RevealRequest<T['target']>['target']) {
    this.set({ reveal: { key, target, sequence: ++this.sequence } });
  }

  protected failedOf(key: string, field: T['field']): T['typed'][] {
    return this.state.operations.filter(
      (operation): operation is T['typed'] =>
        this.isTyped(operation) && operation.state === 'failed' && this.keysOf(operation).includes(key) && this.fieldOf(operation) === field,
    );
  }

  /** Failed changes with typed text of these rows */
  protected parkedOf(keys: ReadonlySet<string>): T['typed'][] {
    return this.state.operations.filter(
      (operation): operation is T['typed'] => this.isTyped(operation) && operation.state === 'failed' && keys.has(operation.key),
    );
  }

  /** The newest content replaces one that was not sent yet, and follows one that may be stored already */
  protected changeContent(
    field: T['field'],
    key: string,
    baseVersion: string | undefined,
    create: (base: Omit<PendingEdit<T['item']>, 'kind'>) => T['typed'],
  ) {
    const earlier = this.state.operations
      .filter(
        (operation): operation is T['typed'] & PendingEdit<T['item']> =>
          operation.key === key && this.isTyped(operation) && operation.kind !== 'add' && this.fieldOf(operation) === field,
      )
      .pop();
    if (earlier && earlier.request === undefined) {
      this.replace(changed(create(earlier), { state: 'waiting', failure: undefined }));
      void this.run();
      return;
    }

    const lastSeen = this.view().items.find((item) => item.id === key) ?? this.lastSeen.get(key);
    if (!lastSeen) {
      return;
    }
    // A failed one goes first again, unchanged, because it may be stored
    this.failedOf(key, field).forEach((operation) => this.replace(changed(operation, { state: 'waiting', failure: undefined })));
    const seenVersion = baseVersion || this.versionOf(lastSeen, field) || undefined;
    this.push(create({ id: createIdempotencyKey(), key, state: 'waiting', baseVersion: earlier?.baseVersion ?? seenVersion, lastSeen }));
  }

  /** Deletes rows and offers to undo it. `keys` are the row of the entry and all that leave with it */
  protected pushDelete(entry: T['deleted'], keys: ReadonlySet<string>) {
    const parked = this.parkedOf(keys);
    this.set({
      deletes: [...this.state.deletes, entry],
      operations: this.state.operations.filter((operation) => !parked.includes(operation)),
      drafts: new Map([...this.state.drafts].filter(([, draft]) => !keys.has(draft.key))),
    });
    this.push({ kind: 'remove', id: entry.id, key: entry.key, state: 'waiting' } satisfies RemoveOperation);
    this.options.notify({ tone: 'success', title: `Deleted ${entry.title}`, undo: () => this.undoDelete(entry.id) });
  }

  /** Closes an input whose row or place is gone, and keeps its content as a failed change */
  protected closeDraft(id: string, draft: T['draft'], failure: ChangeFailure) {
    this.setDraft(id, undefined);
    const operation = this.failedFrom(draft, failure);
    if (operation) {
      this.set({ operations: [...this.state.operations, operation] });
    }
  }

  protected get goneFailure(): ChangeFailure {
    return { reason: 'missing', message: this.texts.gone };
  }

  // ---- Sending

  /** The next operation that waits for no earlier change of the same row. Refused text holds nothing back, unless the row itself is missing */
  private next(): T['operation'] | undefined {
    const blocked = new Set<string>();
    for (const operation of this.state.operations) {
      const keys = this.keysOf(operation);
      if (operation.state === 'waiting' && !keys.some((key) => blocked.has(key))) {
        return operation;
      }
      if (operation.state !== 'failed' || operation.kind === 'add') {
        keys.forEach((key) => blocked.add(key));
      }
    }
    return undefined;
  }

  protected async run() {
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

  private async send(waiting: T['operation']) {
    const request = waiting.request ?? this.requestFor(waiting);
    if (request === undefined) {
      await this.fail(waiting, new ApiError(404));
      return;
    }
    const operation = changed(waiting, { state: 'sending', request });
    this.replace(operation);

    try {
      await repeatUntilAnswered(() => this.request(operation), this.options.delays ?? repeatDelays);
      this.drop(operation);
      if (operation.kind === 'remove' || operation.kind === 'restore') {
        this.linkedFrom?.reload();
      }
    } catch (error) {
      if (error instanceof SessionEndedError) {
        // Not decided: it waits, unchanged, for the same person
        this.replace(changed(operation, { state: 'waiting' }));
        return;
      }
      await this.fail(operation, error);
    }
  }

  /** The newest version made by this page's own changes from the one the person saw */
  protected currentVersion(version: string | undefined): string | undefined {
    let current = version;
    for (let next = current && this.nextVersions.get(current); next; next = this.nextVersions.get(next)) {
      current = next;
    }
    return current;
  }

  /** Remembers that a change of this page made one version from another */
  protected followVersion(from: string, to: string) {
    if (from !== to) {
      this.nextVersions.set(from, to);
    }
  }

  /** Applies an answer to the stored list. A fetch still running may hold an older list, so it is stopped first */
  protected async store(update: (items: readonly T['item'][]) => readonly T['item'][]) {
    await this.options.cancelRefetch();
    this.options.write(update(this.options.read()));
  }

  /** Ends an undo that was stored: unsaved text of the restored rows is back with them */
  protected finishRestore(entry: T['deleted'], restored: readonly T['item'][], description?: string) {
    this.set({
      deletes: this.state.deletes.filter((candidate) => candidate.id !== entry.id),
      operations: [...this.state.operations, ...entry.typed.map((operation) => this.basedOnRestored(operation, restored))],
    });
    this.options.notify({ tone: 'success', title: `Restored ${entry.title}`, description });
  }

  /**
   * A restored row has new versions, so a change typed before its delete would conflict with nothing but the undo.
   * It counts as based on the restored row, unless that has content the person had not seen.
   */
  private basedOnRestored(operation: T['typed'], restored: readonly T['item'][]): T['typed'] {
    const item = restored.find(({ id }) => this.keyOf(id) === operation.key);
    if (operation.kind === 'add' || !item) {
      return operation;
    }
    // A new request, because the former one names the deleted row
    const renewed = changed(operation, { id: createIdempotencyKey(), request: undefined });
    return this.isSeen(operation, item) ? { ...renewed, baseVersion: undefined } : renewed;
  }

  /**
   * A change without an answer keeps its request, and another change of the same row may be stored before it is sent again.
   * A conflict then says two things: the server never stored it, and its request names a version this page itself has replaced.
   * Returns it with a new request, or nothing when the request was up to date and someone else changed the row.
   */
  private basedOnOwnChanges(operation: T['typed']): T['typed'] | undefined {
    if (!('baseVersion' in operation) || operation.baseVersion === undefined) {
      return undefined;
    }
    const renewed = changed(operation, { id: createIdempotencyKey(), state: 'waiting', request: undefined });
    return JSON.stringify(this.requestFor(renewed)) === JSON.stringify(operation.request) ? undefined : renewed;
  }

  // ---- Failures

  protected failureFor(error: unknown): ChangeFailure {
    if (error instanceof OutcomeUnknownError) {
      return { reason: 'unknown', message: noAnswerMessage };
    }
    if (isNotFound(error)) {
      return this.goneFailure;
    }
    const isChanged = error instanceof ApiError && error.code !== undefined && this.texts.changedCodes.includes(error.code);
    return { reason: isChanged ? 'changed' : 'refused', message: this.texts.refusal(error) };
  }

  /** Keeps typed text with the reason; takes back any other change and says why */
  private async fail(operation: T['operation'], error: unknown) {
    if (this.isTyped(operation)) {
      const failure = this.failureFor(error);
      const renewed = failure.reason === 'changed' ? this.basedOnOwnChanges(operation) : undefined;
      if (renewed) {
        this.set({ operations: this.state.operations.map((other) => (other.id === operation.id ? renewed : other)) });
        return;
      }
      const kept = this.keptAfter(operation, failure);
      const owner = this.state.deletes.find((entry) => entry.state !== 'unresolved' && this.isDeletedWith(entry, operation.key));
      if (owner) {
        // Its row was deleted here meanwhile
        this.drop(operation);
        this.replaceDelete({ ...owner, typed: [...owner.typed, ...kept] });
      } else {
        this.set({ operations: this.state.operations.flatMap((other) => (other.id === operation.id ? kept : [other])) });
        this.options.notify({ tone: 'error', title: 'Not saved', description: failure.message });
      }
      if (failure.reason !== 'unknown') {
        await this.refresh().catch(() => undefined);
      }
      return;
    }

    this.drop(operation);
    if (operation.kind === 'remove') {
      this.failRemove(operation, error);
    } else if (operation.kind === 'restore') {
      this.failRestore(operation as PendingOperation as RestoreOperation, error);
    } else {
      this.failPlaced(operation, error);
    }
    await this.refresh().catch(() => undefined);
  }

  private failRemove({ id: deletedId, request }: T['operation'], error: unknown) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry) {
      return;
    }
    // An undo that waited for this delete has nothing left to do
    const isItsUndo = (operation: PendingOperation) => operation.kind === 'restore' && (operation as RestoreOperation).deletedId === deletedId;
    const operations = this.state.operations.filter((operation) => !isItsUndo(operation));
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
        : { tone: 'error', title: `${entry.title} was not deleted`, description: this.texts.refusal(error) },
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
        ? `${noAnswerMessage} Try again with “Undo”.`
        : isNotFound(error)
          ? this.texts.restorePlaceGone
          : `${this.texts.refusal(error)} You can try again with “Undo”.`,
    });
  }
}
