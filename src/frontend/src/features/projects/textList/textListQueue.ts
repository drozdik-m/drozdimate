import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError } from '@/lib/api/idempotency';
import { formatNumber } from '@/lib/numbers';
import { ChangeQueue, isNotFound, noAnswerMessage, type QueueTexts, type QueueTypes } from '../changes/changeQueue';
import { withDeletedNeighbors, type ChangeFailure, type RestoreOperation } from '../changes/pendingChange';
import { addedOnlyMessage } from '../variants/assignMessages';
import {
  isShared,
  isTyped,
  keysOf,
  viewTexts,
  withFailedAddsLast,
  type AddOperation,
  type AssignOperation,
  type ChooseOperation,
  type DeletedText,
  type EditOperation,
  type SharedOperation,
  type TextListRules,
  type TextListTypes,
  type TextListView,
  type TextOperation,
  type TypedOperation,
} from './pendingTexts';
import { quote } from './shortText';
import { editItem, insertItem, moveItem, previousOf, removeItem, withoutVersions } from './textList';

/** What an open input holds that is not handed to the queue yet */
export type TextDraft<T extends TextListTypes> =
  | { kind: 'new'; key: string; baseVersion?: undefined; group: T['group']; text: string }
  | { kind: T['field']; key: string; baseVersion?: string; text: string };

/** The types of `ChangeQueue` for a list of texts */
export interface TextListQueueTypes<T extends TextListTypes> extends QueueTypes {
  item: T['item'];
  operation: TextOperation<T>;
  typed: TypedOperation<T>;
  field: T['field'];
  draft: TextDraft<T>;
  deleted: DeletedText<T>;
  target: 'text';
}

/** The words of a list for its messages */
export interface TextListWords extends QueueTexts {
  /** One entry within a sentence, such as "boundary" */
  noun: string;
  /** The properties a person chooses, within "The source of … was not changed" */
  choices: Readonly<Partial<Record<string, string>>>;
}

/** An entry that came back, and what it lost */
export interface RestoredText<T extends TextListTypes> {
  item: T['item'];
  /** For the message, such as that its source is gone */
  description?: string;
}

/** What the queue keeps of a request for one stored entry. `body` depends on the kind of change */
interface EntryRequest {
  itemId: string;
  body?: unknown;
}

interface RestoreRequest {
  copy: object;
  previousIds: readonly string[];
}

/** The message that a copy failed replaces the one that announced it */
const duplicateMessage = (operationId: string) => `duplicate-${operationId}`;

/**
 * The changes of a list of texts in one or more groups: add (typed or pasted), edit, choose, move, duplicate, delete and undo.
 * Its subclasses know what an entry has besides its text and description, and how each change is sent.
 */
export abstract class TextListQueue<T extends TextListTypes> extends ChangeQueue<TextListQueueTypes<T>> {
  // ---- What a subclass knows

  protected abstract override readonly texts: TextListWords;
  protected abstract readonly rules: TextListRules<T>;

  /** Why a text can never be stored as it is, `undefined` when it can */
  protected abstract problemOf(text: string): string | undefined;

  protected abstract sendAdd(operationId: string, group: T['group'], texts: readonly string[]): Promise<readonly T['item'][]>;
  protected abstract sendContent(operationId: string, itemId: string, operation: EditOperation<T> | ChooseOperation<T>, version: string): Promise<T['item']>;
  protected abstract sendMove(operationId: string, itemId: string, group: T['group'], afterId: string | null): Promise<unknown>;

  // Only for a list whose entries can have a module
  protected sendAssign?(operationId: string, itemId: string, body: { moduleId: string | null; version: string }): Promise<T['item']>;
  /** Why an entry did not get its module, when this needs more than the code. The stored list may be loaded again for it */
  protected assignRefusal?(key: string, code: string | undefined): Promise<string | undefined>;

  /** Only for a list whose entries can be duplicated */
  protected sendDuplicate?(operationId: string, itemId: string): Promise<T['item']>;

  // Only for a list with an undo of its deletes (018 research R-10)
  protected sendRemove?(operationId: string, itemId: string): Promise<T['copy']>;
  /** The content of a deleted entry, and the ids of the entries before it, nearest first */
  protected readCopy?(copy: T['copy']): { content: Partial<T['item']>; previousIds: readonly string[] };
  protected sendRestore?(operationId: string, copy: T['copy'], previousIds: readonly string[]): Promise<RestoredText<T>>;

  /** Sends an operation only this list has and applies its answer to the stored list */
  protected requestOwn?(operation: T['own'], itemId: string): Promise<void>;

  /** Gives an entry that is added again what a text alone does not hold */
  protected abstract copyValues(newKey: string, item: T['item']): void;

  /** What a draft of a field changes, `undefined` when it cannot be stored */
  protected changeFrom(field: T['field'], text: string): Partial<T['item']> | undefined {
    return { [field]: field === 'text' ? text.trim() : text } as Partial<T['item']>;
  }

  /** The copy of a delete with the ids its linked entries have now. One restored since then has a new id (012 research R-11) */
  protected withCurrentLinks(copy: T['copy']): T['copy'] {
    return copy;
  }

  /** A choice was refused with this code */
  protected onChoiceRefused?(code: string | undefined): void;

  /** The message that a failed move replaces, if any */
  protected noticeKeyOf?(operation: TextOperation<T>): string | undefined;

  // ---- What `ChangeQueue` asks

  /** The entries on screen, by keys */
  view(): TextListView<T> {
    return viewTexts(this.rules, this.options.read(), this.state);
  }

  protected isTyped(operation: TextOperation<T>): operation is TypedOperation<T> {
    return isTyped<T>(operation);
  }

  protected fieldOf(operation: TypedOperation<T>): T['field'] {
    return operation.kind === 'add' ? 'text' : operation.field;
  }

  protected override keysOf(operation: TextOperation<T>): readonly string[] {
    return keysOf<T>(operation);
  }

  protected versionOf(item: T['item']): string {
    return item.version;
  }

  protected isSameDraft(a: TextDraft<T>, b: TextDraft<T>): boolean {
    return a.text === b.text;
  }

  protected find(key: string): T['item'] | undefined {
    return this.view().items.find((candidate) => candidate.id === key);
  }

  // ---- Changes, called by the page

  /**
   * Adds entries after the last one of their group in one request, so a pasted list is stored as a whole (010 research R-05).
   * Texts that are too long are not sent; each becomes a row that is not saved. Returns the keys in the order of the texts.
   */
  add(group: T['group'], texts: readonly string[]): string[] {
    const rows = texts.map((text) => ({ key: createIdempotencyKey(), text }));
    const base = { kind: 'add', group } as const;
    const invalid = rows.flatMap((row): AddOperation<T>[] => {
      const message = this.problemOf(row.text);
      return message === undefined
        ? []
        : [{ ...base, id: createIdempotencyKey(), key: row.key, rows: [row], state: 'failed', failure: { reason: 'refused', message } }];
    });
    if (invalid.length > 0) {
      this.set({ operations: [...this.state.operations, ...invalid] });
      this.options.notify({
        tone: 'error',
        title: 'Not saved',
        description: invalid.length === 1 ? invalid[0].failure?.message : `${formatNumber(invalid.length)} of the texts are too long.`,
      });
    }
    const valid = rows.filter((row) => !invalid.some(({ key }) => key === row.key));
    if (valid.length > 0) {
      this.push({ ...base, id: createIdempotencyKey(), key: valid[0].key, rows: valid, state: 'waiting' } satisfies AddOperation<T>);
    }
    return rows.map(({ key }) => key);
  }

  /** `baseVersion` is the version shown when the person started to type */
  changeText(key: string, text: string, baseVersion?: string) {
    const add = this.state.operations.find(
      (operation): operation is AddOperation<T> => operation.kind === 'add' && this.keysOf(operation).includes(key),
    );
    if (add && add.request === undefined) {
      this.keepOrderOnScreen();
      this.replace({ ...add, rows: add.rows.map((row) => (row.key === key ? { key, text } : row)), state: 'waiting', failure: undefined });
      void this.run();
      return;
    }
    this.edit('text', key, { text } as Partial<T['item']>, baseVersion);
  }

  override retry(key: string, field: T['field']) {
    this.keepOrderOnScreen();
    super.retry(key, field);
  }

  /** Texts that were not saved are shown last. Sent again, they have to be stored last too */
  private keepOrderOnScreen() {
    this.set({ operations: withFailedAddsLast<T>(this.state.operations) });
  }

  describe(key: string, description: string, baseVersion?: string) {
    this.edit('description', key, { description } as Partial<T['item']>, baseVersion);
  }

  /** Changes something typed */
  protected edit(field: T['field'], key: string, change: Partial<T['item']>, baseVersion?: string) {
    this.changeContent(field, key, baseVersion, (base) => ({ ...base, kind: 'edit', field, change }));
  }

  /** Stores a choice. Two quick ones of the same kind become one request */
  protected choose(key: string, property: keyof T['item'], change: Partial<T['item']>) {
    const item = this.find(key);
    if (!item || item[property] === change[property]) {
      return;
    }
    const waiting = this.state.operations.find(
      (operation): operation is ChooseOperation<T> =>
        operation.kind === 'choose' && operation.key === key && (operation as ChooseOperation<T>).property === property && operation.request === undefined,
    );
    if (waiting) {
      this.replace({ ...waiting, change });
      return;
    }
    this.push({
      kind: 'choose',
      id: createIdempotencyKey(),
      key,
      state: 'waiting',
      property,
      change,
      baseVersion: item.version || undefined,
    } satisfies ChooseOperation<T>);
  }

  /**
   * Gives an entry a module of its own, or none. Two presses that are not sent yet become one request (018 research R-20).
   * `addedModule` names a module that was added for this entry
   */
  assign(key: string, moduleId: string | null, addedModule?: string) {
    const item = this.find(key);
    if (!item || item.moduleId === moduleId) {
      return;
    }
    const waiting = this.state.operations.find(
      (operation): operation is AssignOperation => operation.kind === 'assign' && operation.key === key && operation.request === undefined,
    );
    if (waiting) {
      this.replace({ ...waiting, moduleId, addedModule });
      return;
    }
    this.push({
      kind: 'assign',
      id: createIdempotencyKey(),
      key,
      state: 'waiting',
      moduleId,
      baseVersion: item.moduleVersion || undefined,
      addedModule,
    } satisfies AssignOperation);
  }

  /** Moves an entry next to another one, by a drag. Without a message: reordering makes many of them */
  move(key: string, group: T['group'], afterKey: string | null) {
    const { items } = this.view();
    if (!items.some((candidate) => candidate.id === key)) {
      return;
    }
    const afterKeys = afterKey === null ? [] : [afterKey, ...previousOf(items, afterKey, this.rules.grouping)].filter((other) => other !== key);
    this.push({ kind: 'move', id: createIdempotencyKey(), key, state: 'waiting', group, afterKeys });
    this.reveal(key, 'handle');
  }

  /** Puts a copy after an entry and asks to open its text. Returns the key of the copy, or nothing if there is no copy to make */
  duplicate(key: string): string | undefined {
    const { items, statuses } = this.view();
    // A second click while the first copy is being made would copy twice
    if (!items.some((candidate) => candidate.id === key) || statuses.get(key)?.isDuplicating) {
      return undefined;
    }
    const id = createIdempotencyKey();
    const copyKey = createIdempotencyKey();
    this.push({ kind: 'duplicate', id, key, state: 'waiting', copyKey });
    this.reveal(copyKey, 'text');
    // The original may show a text that is not stored, which the copy does not get
    const copy = this.find(copyKey);
    this.options.notify({ tone: 'success', title: `Duplicated ${copy ? quote(copy.text) : `the ${this.texts.noun}`}`, key: duplicateMessage(id) });
    return copyKey;
  }

  /** Deletes an entry and offers to undo it */
  remove(key: string) {
    const { items } = this.view();
    const item = items.find((candidate) => candidate.id === key);
    if (!item) {
      return;
    }
    const keys = new Set([key]);
    this.pushDelete(
      {
        id: createIdempotencyKey(),
        key,
        title: quote(item.text),
        // An undo gives it new versions
        item: withoutVersions(item),
        previousKeys: this.withDeleted(key, this.rules.grouping.of(item), previousOf(items, key, this.rules.grouping)),
        state: 'ready',
        // What could not be saved leaves with its row and comes back with it
        typed: this.parkedOf(keys),
      },
      keys,
    );
  }

  /** Adds an entry that someone else deleted again, at the end of its group, with all its values */
  saveAsNew(key: string) {
    const item = this.find(key);
    if (!item) {
      return;
    }
    this.set({ operations: this.state.operations.filter((operation) => operation.key !== key) });
    const [newKey] = this.add(this.rules.grouping.of(item), [item.text]);
    if (item.description !== '') {
      this.describe(newKey, item.description);
    }
    this.copyValues(newKey, item);
    this.reveal(newKey, 'handle');
  }

  protected override retried(operation: TypedOperation<T>): TypedOperation<T> {
    // Too long as it is; editing it replaces the text
    const isInvalid = operation.kind === 'add' && operation.rows.some(({ text }) => this.problemOf(text) !== undefined);
    return isInvalid ? operation : super.retried(operation);
  }

  /** The server stores all texts of an add or none, so each refused one becomes a row of its own to correct or discard */
  protected override keptAfter(operation: TypedOperation<T>, failure: ChangeFailure): TypedOperation<T>[] {
    if (operation.kind !== 'add' || failure.reason === 'unknown') {
      return super.keptAfter(operation, failure);
    }
    return operation.rows.map((row) => ({
      ...operation,
      id: createIdempotencyKey(),
      key: row.key,
      rows: [row],
      state: 'failed',
      failure,
      request: undefined,
    }));
  }

  protected closeDrafts() {
    if (this.state.drafts.size === 0) {
      return;
    }
    const present = new Set(this.view().items.map(({ id }) => id));
    for (const [id, draft] of this.state.drafts) {
      if (draft.kind !== 'new' && !present.has(draft.key)) {
        this.closeDraft(id, draft, this.goneFailure);
      }
    }
  }

  protected failedFrom({ kind, key, text, baseVersion }: TextDraft<T>, failure: ChangeFailure): TypedOperation<T> | undefined {
    const lastSeen = this.lastSeen.get(key);
    const change = kind === 'new' || text.trim() === '' ? undefined : this.changeFrom(kind, text);
    return lastSeen && change && { id: createIdempotencyKey(), key, state: 'failed', failure, baseVersion, lastSeen, kind: 'edit', field: kind, change };
  }

  private withDeleted(key: string, group: T['group'], previousIds: readonly string[]): string[] {
    const earlier = this.state.deletes
      .filter((entry) => entry.key !== key && entry.state !== 'unresolved' && this.rules.grouping.of(entry.item) === group)
      .map((entry) => ({ id: entry.key, previousIds: entry.previousKeys }));
    return withDeletedNeighbors({ id: key, previousIds }, earlier);
  }

  // ---- Sending

  protected requestFor(operation: TextOperation<T>): unknown {
    if (!isShared<T>(operation)) {
      return this.entryRequest(operation.key);
    }
    switch (operation.kind) {
      case 'add':
        return { texts: operation.rows.map(({ text }) => text) };
      case 'restore':
        return this.restoreRequestFor(operation);
      case 'edit':
      case 'choose': {
        const itemId = this.idOf(operation.key);
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find(({ id }) => id === itemId)?.version;
        return version === undefined ? undefined : this.entryRequest(operation.key, version);
      }
      case 'assign': {
        const itemId = this.idOf(operation.key);
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find(({ id }) => id === itemId)?.moduleVersion;
        return version === undefined ? undefined : this.entryRequest(operation.key, { moduleId: operation.moduleId, version });
      }
      case 'move':
        return this.entryRequest(operation.key, operation.afterKeys.map((key) => this.idOf(key)).find((id) => id !== undefined) ?? null);
      case 'duplicate':
      case 'remove':
        return this.entryRequest(operation.key);
    }
  }

  private entryRequest(key: string, body?: unknown): EntryRequest | undefined {
    const itemId = this.idOf(key);
    return itemId === undefined ? undefined : { itemId, body };
  }

  private restoreRequestFor({ deletedId }: RestoreOperation): RestoreRequest | undefined {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    return (
      entry?.copy && {
        copy: this.withCurrentLinks(entry.copy),
        previousIds: entry.previousKeys.map((key) => this.idOf(key)).filter((id) => id !== undefined),
      }
    );
  }

  protected async request(operation: TextOperation<T>) {
    const { itemId, body } = operation.request as EntryRequest;
    if (isShared<T>(operation)) {
      await this.requestShared(operation, itemId, body);
    } else {
      await this.requestOwn?.(operation, itemId);
    }
  }

  private async requestShared(operation: SharedOperation<T>, itemId: string, body: unknown) {
    const { grouping } = this.rules;
    const { id } = operation;

    switch (operation.kind) {
      case 'add': {
        const added = await this.sendAdd(id, operation.group, (operation.request as { texts: readonly string[] }).texts);
        added.forEach((item, index) => this.link(item.id, operation.rows[index].key));
        const ids = new Set(added.map((item) => item.id));
        await this.store((items) => [...items.filter((item) => !ids.has(item.id)), ...added]);
        break;
      }
      case 'restore':
        await this.requestRestore(operation);
        break;
      case 'edit':
      case 'choose': {
        const version = body as string;
        const answer = await this.sendContent(id, itemId, operation, version);
        this.followVersion(version, answer.version);
        // The place in the answer may be older than a move
        await this.store((items) => items.map((item) => (item.id === itemId ? grouping.into(answer, grouping.of(item)) : item)));
        break;
      }
      case 'assign': {
        const request = body as { moduleId: string | null; version: string };
        const answer = await this.sendAssign?.(id, itemId, request);
        if (!answer) {
          throw new Error(`Nothing assigns a ${this.texts.noun} to a module.`);
        }
        const { moduleId, moduleVersion = '' } = answer;
        this.followVersion(request.version, moduleVersion);
        // Only the module: what the answer says besides may be newer than an open input
        await this.store((items) => editItem(items, itemId, { moduleId, moduleVersion } as Partial<T['item']>));
        break;
      }
      case 'move': {
        const afterId = body as string | null;
        await this.sendMove(id, itemId, operation.group, afterId);
        await this.store((items) => moveItem(items, itemId, operation.group, afterId === null ? [] : [afterId], grouping));
        break;
      }
      case 'duplicate': {
        const copy = await this.sendDuplicate?.(id, itemId);
        if (!copy) {
          throw new Error(`Nothing duplicates a ${this.texts.noun}.`);
        }
        this.link(copy.id, operation.copyKey);
        await this.store((items) => insertItem(removeItem(items, copy.id), copy, [itemId], grouping));
        break;
      }
      case 'remove':
        if (!this.sendRemove) {
          throw new Error(`Nothing deletes a ${this.texts.noun} here.`);
        }
        this.recordCopy(id, await this.sendRemove(id, itemId));
        await this.store((items) => removeItem(items, itemId));
        break;
    }
  }

  /** Keeps the server's copy of a delete, which includes changes of other members that this page had not seen */
  private recordCopy(deletedId: string, copy: T['copy']) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry || !this.readCopy) {
      return;
    }
    const { content, previousIds } = this.readCopy(copy);
    const item = { ...entry.item, ...content };
    const previousKeys = this.withDeleted(
      entry.key,
      this.rules.grouping.of(item),
      previousIds.map((id) => this.keyOf(id)),
    );
    this.replaceDelete({ ...entry, copy, previousKeys, title: quote(item.text), item });
  }

  private async requestRestore({ id, deletedId, key, request }: RestoreOperation) {
    const { copy, previousIds } = request as RestoreRequest;
    const restored = await this.sendRestore?.(id, copy, previousIds);
    if (!restored) {
      throw new Error(`Nothing restores a ${this.texts.noun}.`);
    }
    const { item, description } = restored;
    this.link(item.id, key);
    await this.store((items) => insertItem(removeItem(items, item.id), item, previousIds, this.rules.grouping));

    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (entry) {
      this.finishRestore(entry, [item], description);
    }
  }

  protected isSeen(operation: TypedOperation<T>, restored: T['item']): boolean {
    return operation.kind !== 'add' && restored.text === operation.lastSeen.text && restored.description === operation.lastSeen.description;
  }

  // ---- Failures

  protected failPlaced(operation: TextOperation<T>, error: unknown) {
    const { noun } = this.texts;
    const item = this.find(operation.key);
    const name = item ? quote(item.text) : `The ${noun}`;
    if (operation.kind === 'choose') {
      this.failChoice(operation as ChooseOperation<T>, name, error);
      return;
    }

    if (isShared<T>(operation) && operation.kind === 'assign') {
      void this.failAssign(operation, name, error);
      return;
    }

    const isUnknown = error instanceof OutcomeUnknownError;
    const description = isUnknown ? `${noAnswerMessage} Try again.` : isNotFound(error) ? 'It no longer exists.' : this.texts.refusal(error);
    if (isShared<T>(operation) && operation.kind === 'duplicate') {
      this.keepTextOfCopy(operation.copyKey);
      this.options.notify({ tone: 'error', title: `${name} was not duplicated`, description, key: duplicateMessage(operation.id) });
      return;
    }
    // Its message said that it moved. A message about a later move stays
    const key = this.noticeKeyOf?.(operation);
    this.options.notify({ tone: 'error', title: `${name} was not moved`, description, ...(key !== undefined && { key }) });
  }

  private failChoice({ property }: ChooseOperation<T>, name: string, error: unknown) {
    const { noun, choices, changedCodes, gone, refusal } = this.texts;
    const code = error instanceof ApiError ? error.code : undefined;
    this.onChoiceRefused?.(code);
    this.options.notify({
      tone: 'error',
      title: `The ${choices[String(property)] ?? 'choice'} of ${name} was not changed`,
      description:
        error instanceof OutcomeUnknownError
          ? `${noAnswerMessage} Try again.`
          : isNotFound(error)
            ? gone
            : code !== undefined && changedCodes.includes(code)
              ? `Someone changed the ${noun}. You see the latest version now.`
              : refusal(error),
    });
  }

  private async failAssign({ key, moduleId, addedModule }: AssignOperation, name: string, error: unknown) {
    const code = error instanceof ApiError ? error.code : undefined;
    if (code === 'ModuleNotFound') {
      this.modules?.reload();
    }
    const description =
      error instanceof OutcomeUnknownError
        ? `${noAnswerMessage} Try again.`
        : isNotFound(error)
          ? this.texts.gone
          : ((await this.assignRefusal?.(key, code)) ?? this.texts.refusal(error));
    if (addedModule !== undefined) {
      this.options.notify({ tone: 'error', title: addedOnlyMessage(addedModule), description, retry: () => this.assign(key, moduleId, addedModule) });
      return;
    }
    this.options.notify({ tone: 'error', title: `The module of ${name} was not changed`, description });
  }

  /** A copy that could not be made has no row any more. What was typed for it stays, to be saved as a new entry */
  private keepTextOfCopy(copyKey: string) {
    const failure: ChangeFailure = { reason: 'missing', message: 'The copy could not be made.' };
    this.set({
      operations: this.state.operations.map((operation) =>
        isTyped<T>(operation) && operation.key === copyKey ? { ...operation, state: 'failed', failure } : operation,
      ),
    });
    for (const [id, draft] of this.state.drafts) {
      if (draft.key === copyKey) {
        this.closeDraft(id, draft, failure);
      }
    }
  }
}
