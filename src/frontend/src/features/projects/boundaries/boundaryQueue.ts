import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError } from '@/lib/api/idempotency';
import type { Boundary, BoundaryType, DeletedBoundary } from '../api';
import {
  sendAddBoundaries,
  sendChangeText,
  sendChangeType,
  sendDeleteBoundary,
  sendDescribeBoundary,
  sendDuplicateBoundary,
  sendMoveBoundary,
  sendRestoreBoundary,
  sendSetSource,
  type AddBoundariesBody,
  type ChangeBoundaryTextBody,
  type ChangeBoundaryTypeBody,
  type DescribeBoundaryBody,
  type MoveBoundaryBody,
  type RestoreBoundaryBody,
  type SetBoundarySourceBody,
} from '../api/boundaryRequests';
import { ChangeQueue, isNotFound, noAnswerMessage, type ChangeQueueOptions, type ChangeQueueState, type QueueTexts } from '../changes/changeQueue';
import { withDeletedNeighbors, type ChangeFailure, type RestoreOperation } from '../changes/pendingChange';
import { boundaryTextSchema } from '../schemas';
import { changeBoundaryType, editBoundary, insertBoundary, moveBoundary, previousOf, removeBoundary } from './boundaryList';
import { quote, refusalMessage, type BoundaryField } from './boundaryMessages';
import { textsOf } from './boundaryTypes';
import {
  applyOperations,
  fieldOf,
  isTyped,
  keysOf,
  withFailedAddsLast,
  type AddOperation,
  type BoundaryOperation,
  type DeletedEntry,
  type PendingView,
  type TypedOperation,
} from './pendingBoundaries';

/** What an open input holds that is not handed to the queue yet */
export type BoundaryDraft =
  | { kind: 'new'; key: string; baseVersion?: undefined; type: BoundaryType; text: string }
  | { kind: BoundaryField; key: string; baseVersion?: string; text: string };

export interface BoundaryQueueTypes {
  item: Boundary;
  operation: BoundaryOperation;
  typed: TypedOperation;
  field: BoundaryField;
  draft: BoundaryDraft;
  deleted: DeletedEntry;
  target: 'text';
}

export type BoundaryQueueState = ChangeQueueState<BoundaryQueueTypes>;

export interface BoundaryQueueOptions extends ChangeQueueOptions<Boundary> {
  /** Fetches the documents again, after a source turned out to be gone */
  refetchDocuments: () => void;
}

/** Messages about moves from the menu replace each other, so they never pile up over the list */
const moveMessage = 'move';

/** The message that a copy failed replaces the one that announced it */
const duplicateMessage = (operationId: string) => `duplicate-${operationId}`;

/** Why a text can never be stored as it is, `undefined` when it can */
const problemOf = (text: string) => boundaryTextSchema.safeParse(text).error?.issues[0]?.message;

/** The changes of one project's boundaries */
export class BoundaryQueue extends ChangeQueue<BoundaryQueueTypes> {
  protected readonly texts: QueueTexts = {
    gone: 'This boundary was deleted by someone else.',
    restorePlaceGone: 'The project no longer exists.',
    changedCodes: ['BoundaryChanged'],
    refusal: refusalMessage,
  };
  private readonly refetchDocuments: () => void;
  /** The last move from the menu, whose message may still be shown */
  private lastMenuMove?: string;

  constructor({ refetchDocuments, ...options }: BoundaryQueueOptions) {
    super(options);
    this.refetchDocuments = refetchDocuments;
  }

  /** The boundaries on screen, by keys */
  view(): PendingView {
    return viewBoundaries(this.options.read(), this.state);
  }

  protected isTyped(operation: BoundaryOperation): operation is TypedOperation {
    return isTyped(operation);
  }

  protected fieldOf(operation: Pick<TypedOperation, 'kind'>): BoundaryField {
    return fieldOf(operation);
  }

  protected override keysOf(operation: BoundaryOperation): readonly string[] {
    return keysOf(operation);
  }

  protected versionOf(boundary: Boundary): string {
    return boundary.version;
  }

  protected isSameDraft(a: BoundaryDraft, b: BoundaryDraft): boolean {
    return a.text === b.text;
  }

  // ---- Changes, called by the page

  /**
   * Adds boundaries after the last one of their type in one request, so a pasted list is stored as a whole (research R-05).
   * Texts that are too long are not sent; each becomes a row that is not saved. Returns the keys in the order of the texts.
   */
  add(type: BoundaryType, texts: readonly string[]): string[] {
    const rows = texts.map((text) => ({ key: createIdempotencyKey(), text }));
    const base = { kind: 'add', type } as const;
    const invalid = rows.flatMap((row): AddOperation[] => {
      const message = problemOf(row.text);
      return message === undefined
        ? []
        : [{ ...base, id: createIdempotencyKey(), key: row.key, rows: [row], state: 'failed', failure: { reason: 'refused', message } }];
    });
    if (invalid.length > 0) {
      this.set({ operations: [...this.state.operations, ...invalid] });
      this.options.notify({
        tone: 'error',
        title: 'Not saved',
        description: invalid.length === 1 ? invalid[0].failure?.message : `${invalid.length} of the texts are too long.`,
      });
    }
    const valid = rows.filter((row) => !invalid.some(({ key }) => key === row.key));
    if (valid.length > 0) {
      this.push({ ...base, id: createIdempotencyKey(), key: valid[0].key, rows: valid, state: 'waiting' });
    }
    return rows.map(({ key }) => key);
  }

  /** `baseVersion` is the version shown when the person started to type */
  changeText(key: string, text: string, baseVersion?: string) {
    const add = this.state.operations.find((operation): operation is AddOperation => operation.kind === 'add' && keysOf(operation).includes(key));
    if (add && add.request === undefined) {
      this.keepOrderOnScreen();
      this.replace({ ...add, rows: add.rows.map((row) => (row.key === key ? { key, text } : row)), state: 'waiting', failure: undefined });
      void this.run();
      return;
    }
    this.changeContent('text', key, baseVersion, (base) => ({ ...base, kind: 'text', text }));
  }

  override retry(key: string, field: BoundaryField) {
    this.keepOrderOnScreen();
    super.retry(key, field);
  }

  /** Texts that were not saved are shown last. Sent again, they have to be stored last too */
  private keepOrderOnScreen() {
    this.set({ operations: withFailedAddsLast(this.state.operations) });
  }

  describe(key: string, description: string, baseVersion?: string) {
    this.changeContent('describe', key, baseVersion, (base) => ({ ...base, kind: 'describe', description }));
  }

  /** Sets the source, or removes it with `null`. A refused choice goes back, because nothing was typed */
  setSource(key: string, sourceDocumentId: string | null) {
    const boundary = this.view().items.find((candidate) => candidate.id === key);
    if (!boundary || boundary.sourceDocumentId === sourceDocumentId) {
      return;
    }
    const waiting = this.state.operations.find((operation) => operation.kind === 'source' && operation.key === key && operation.request === undefined);
    if (waiting) {
      this.replace({ ...waiting, sourceDocumentId } as BoundaryOperation);
      return;
    }
    this.push({ kind: 'source', id: createIdempotencyKey(), key, state: 'waiting', sourceDocumentId, baseVersion: boundary.version || undefined });
  }

  /** Moves a boundary next to another one, by a drag. Without a message: reordering makes many of them */
  move(key: string, type: BoundaryType, afterKey: string | null) {
    const { items } = this.view();
    if (!items.some((candidate) => candidate.id === key)) {
      return;
    }
    const afterKeys = afterKey === null ? [] : [afterKey, ...previousOf(items, afterKey)].filter((other) => other !== key);
    this.push({ kind: 'move', id: createIdempotencyKey(), key, state: 'waiting', type, afterKeys });
    this.reveal(key, 'handle');
  }

  /** Moves a boundary to the end of another group, from its menu. The page keeps the focus in the old group (research R-13) */
  changeType(key: string, type: BoundaryType) {
    const boundary = this.view().items.find((candidate) => candidate.id === key);
    if (!boundary || boundary.type === type) {
      return;
    }
    const id = createIdempotencyKey();
    this.lastMenuMove = id;
    this.push({ kind: 'type', id, key, state: 'waiting', type });
    this.options.notify({ tone: 'success', title: `Moved to ${textsOf(type).heading}`, description: quote(boundary.text), key: moveMessage });
  }

  /** Puts a copy after a boundary and asks to open its text. Returns the key of the copy, or nothing if there is no copy to make */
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
    const copy = this.view().items.find((candidate) => candidate.id === copyKey);
    this.options.notify({ tone: 'success', title: `Duplicated ${copy ? quote(copy.text) : 'the boundary'}`, key: duplicateMessage(id) });
    return copyKey;
  }

  /** Deletes a boundary and offers to undo it */
  remove(key: string) {
    const { items } = this.view();
    const boundary = items.find((candidate) => candidate.id === key);
    if (!boundary) {
      return;
    }
    const keys = new Set([key]);
    this.pushDelete(
      {
        id: createIdempotencyKey(),
        key,
        title: quote(boundary.text),
        // An undo gives it a new version
        boundary: { ...boundary, version: '' },
        previousKeys: this.withDeleted(key, boundary.type, previousOf(items, key)),
        state: 'ready',
        // What could not be saved leaves with its row and comes back with it
        typed: this.parkedOf(keys),
      },
      keys,
    );
  }

  /** Adds a boundary that someone else deleted again, at the end of the same group, with its description and source */
  saveAsNew(key: string) {
    const boundary = this.view().items.find((candidate) => candidate.id === key);
    if (!boundary) {
      return;
    }
    this.set({ operations: this.state.operations.filter((operation) => operation.key !== key) });
    const [newKey] = this.add(boundary.type, [boundary.text]);
    if (boundary.description !== '') {
      this.describe(newKey, boundary.description);
    }
    this.setSource(newKey, boundary.sourceDocumentId);
    this.reveal(newKey, 'handle');
  }

  protected override retried(operation: TypedOperation): TypedOperation {
    // Too long as it is; editing it replaces the text
    const isInvalid = operation.kind === 'add' && operation.rows.some(({ text }) => problemOf(text) !== undefined);
    return isInvalid ? operation : super.retried(operation);
  }

  /** The server stores all texts of an add or none, so each refused one becomes a row of its own to correct or discard */
  protected override keptAfter(operation: TypedOperation, failure: ChangeFailure): TypedOperation[] {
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

  protected failedFrom({ kind, key, text, baseVersion }: BoundaryDraft, failure: ChangeFailure): TypedOperation | undefined {
    const lastSeen = this.lastSeen.get(key);
    if (kind === 'new' || !lastSeen || text.trim() === '') {
      return undefined;
    }
    const base = { id: createIdempotencyKey(), key, state: 'failed', failure, baseVersion, lastSeen } as const;
    return kind === 'text' ? { ...base, kind: 'text', text: text.trim() } : { ...base, kind: 'describe', description: text };
  }

  private withDeleted(key: string, type: BoundaryType, previousIds: readonly string[]): string[] {
    const earlier = this.state.deletes
      .filter((entry) => entry.key !== key && entry.state !== 'unresolved' && entry.boundary.type === type)
      .map((entry) => ({ id: entry.key, previousIds: entry.previousKeys }));
    return withDeletedNeighbors({ id: key, previousIds }, earlier);
  }

  // ---- Sending

  protected requestFor(operation: BoundaryOperation): unknown {
    if (operation.kind === 'add') {
      return { type: operation.type, texts: operation.rows.map(({ text }) => text) } satisfies AddBoundariesBody;
    }
    if (operation.kind === 'restore') {
      return this.restoreRequestFor(operation);
    }

    const boundaryId = this.idOf(operation.key);
    if (boundaryId === undefined) {
      return undefined;
    }
    switch (operation.kind) {
      case 'text':
      case 'describe':
      case 'source': {
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find(({ id }) => id === boundaryId)?.version;
        return version === undefined ? undefined : { boundaryId, body: contentBody(operation, version) };
      }
      case 'move': {
        const afterBoundaryId = operation.afterKeys.map((key) => this.idOf(key)).find((id) => id !== undefined) ?? null;
        return { boundaryId, body: { type: operation.type, afterBoundaryId } satisfies MoveBoundaryBody };
      }
      case 'type':
        return { boundaryId, body: { type: operation.type } satisfies ChangeBoundaryTypeBody };
      case 'duplicate':
      case 'remove':
        return { boundaryId };
    }
  }

  private restoreRequestFor({ deletedId }: RestoreOperation): RestoreBoundaryBody | undefined {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    return (
      entry?.copy && {
        ...entry.copy,
        previousBoundaryIds: entry.previousKeys.map((key) => this.idOf(key)).filter((id) => id !== undefined),
      }
    );
  }

  protected async request(operation: BoundaryOperation) {
    const { projectId } = this.options;
    const { id, request } = operation;

    if (operation.kind === 'add') {
      const added = await sendAddBoundaries(projectId, id, request as AddBoundariesBody);
      added.forEach((boundary, index) => this.link(boundary.id, operation.rows[index].key));
      const ids = new Set(added.map((boundary) => boundary.id));
      await this.store((items) => [...items.filter((item) => !ids.has(item.id)), ...added]);
      return;
    }
    if (operation.kind === 'restore') {
      await this.sendRestore(operation);
      return;
    }

    const { boundaryId, body } = request as { boundaryId: string; body: unknown };
    switch (operation.kind) {
      case 'text':
        await this.storeContent(boundaryId, body as ChangeBoundaryTextBody, await sendChangeText(projectId, id, boundaryId, body as ChangeBoundaryTextBody));
        break;
      case 'describe':
        await this.storeContent(boundaryId, body as DescribeBoundaryBody, await sendDescribeBoundary(projectId, id, boundaryId, body as DescribeBoundaryBody));
        break;
      case 'source':
        await this.storeContent(boundaryId, body as SetBoundarySourceBody, await sendSetSource(projectId, id, boundaryId, body as SetBoundarySourceBody));
        break;
      case 'move': {
        const place = body as MoveBoundaryBody;
        await sendMoveBoundary(projectId, id, boundaryId, place);
        await this.store((items) => moveBoundary(items, boundaryId, place.type, place.afterBoundaryId === null ? [] : [place.afterBoundaryId]));
        break;
      }
      case 'type': {
        const { type } = body as ChangeBoundaryTypeBody;
        await sendChangeType(projectId, id, boundaryId, { type });
        await this.store((items) => changeBoundaryType(items, boundaryId, type));
        break;
      }
      case 'duplicate': {
        const copy = await sendDuplicateBoundary(projectId, id, boundaryId);
        this.link(copy.id, operation.copyKey);
        await this.store((items) => insertBoundary(removeBoundary(items, copy.id), copy, [boundaryId]));
        break;
      }
      case 'remove':
        this.recordCopy(id, await sendDeleteBoundary(projectId, id, boundaryId));
        await this.store((items) => removeBoundary(items, boundaryId));
        break;
    }
  }

  /** Stores the content of an answer. Its place may be older than a move */
  private async storeContent(boundaryId: string, sent: { version: string }, { text, description, sourceDocumentId, version }: Boundary) {
    this.followVersion(sent.version, version);
    await this.store((items) => editBoundary(items, boundaryId, { text, description, sourceDocumentId, version }));
  }

  /** Keeps the server's copy of a delete, which includes changes of other members that this page had not seen */
  private recordCopy(deletedId: string, copy: DeletedBoundary) {
    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (!entry) {
      return;
    }
    const { type, previousBoundaryIds, text, description, sourceDocumentId } = copy;
    const previousKeys = this.withDeleted(
      entry.key,
      type,
      previousBoundaryIds.map((id) => this.keyOf(id)),
    );
    this.replaceDelete({ ...entry, copy, previousKeys, title: quote(text), boundary: { ...entry.boundary, type, text, description, sourceDocumentId } });
  }

  private async sendRestore({ id, deletedId, key, request }: RestoreOperation) {
    const body = request as RestoreBoundaryBody;
    const { boundary, sourceRemoved } = await sendRestoreBoundary(this.options.projectId, id, body);
    this.link(boundary.id, key);
    await this.store((items) => insertBoundary(removeBoundary(items, boundary.id), boundary, body.previousBoundaryIds));

    const entry = this.state.deletes.find((candidate) => candidate.id === deletedId);
    if (entry) {
      this.finishRestore(entry, [boundary], sourceRemoved ? 'Its source document no longer exists.' : undefined);
    }
  }

  protected isSeen(operation: TypedOperation, restored: Boundary): boolean {
    return operation.kind !== 'add' && restored.text === operation.lastSeen.text && restored.description === operation.lastSeen.description;
  }

  protected failPlaced(operation: BoundaryOperation, error: unknown) {
    const { id, kind, key } = operation;
    const boundary = this.view().items.find((item) => item.id === key);
    const name = boundary ? quote(boundary.text) : 'The boundary';
    const isUnknown = error instanceof OutcomeUnknownError;
    const isGone = isNotFound(error);

    if (kind === 'source') {
      const code = error instanceof ApiError ? error.code : undefined;
      if (code === 'BoundarySourceNotFound') {
        this.refetchDocuments();
      }
      this.options.notify({
        tone: 'error',
        title: `The source of ${name} was not changed`,
        description: isUnknown
          ? `${noAnswerMessage} Try again.`
          : isGone
            ? this.texts.gone
            : code === 'BoundaryChanged'
              ? 'Someone changed the boundary. You see the latest version now.'
              : refusalMessage(error),
      });
      return;
    }
    const description = isUnknown ? `${noAnswerMessage} Try again.` : isGone ? 'It no longer exists.' : refusalMessage(error);
    if (operation.kind === 'duplicate') {
      this.keepTextOfCopy(operation.copyKey);
      this.options.notify({ tone: 'error', title: `${name} was not duplicated`, description, key: duplicateMessage(id) });
      return;
    }
    this.options.notify({
      tone: 'error',
      title: `${name} was not moved`,
      description,
      // Its message said that it moved. A message about a later move stays
      ...(id === this.lastMenuMove && { key: moveMessage }),
    });
  }

  /** A copy that could not be made has no row any more. The text typed for it stays, to be saved as a new boundary */
  private keepTextOfCopy(copyKey: string) {
    const failure: ChangeFailure = { reason: 'missing', message: 'The copy could not be made.' };
    this.set({
      operations: this.state.operations.map((operation) =>
        isTyped(operation) && operation.key === copyKey ? { ...operation, state: 'failed', failure } : operation,
      ),
    });
    for (const [id, draft] of this.state.drafts) {
      if (draft.key === copyKey) {
        this.closeDraft(id, draft, failure);
      }
    }
  }
}

function contentBody(
  operation: Extract<BoundaryOperation, { kind: 'text' | 'describe' | 'source' }>,
  version: string,
): ChangeBoundaryTextBody | DescribeBoundaryBody | SetBoundarySourceBody {
  switch (operation.kind) {
    case 'text':
      return { text: operation.text, version };
    case 'describe':
      return { description: operation.description, version };
    case 'source':
      return { sourceDocumentId: operation.sourceDocumentId, version };
  }
}

/** The stored list by keys, with the changes on their way applied */
export function viewBoundaries(
  storedItems: readonly Boundary[],
  { operations, deletes, keysById }: Pick<BoundaryQueueState, 'operations' | 'deletes' | 'keysById'>,
): PendingView {
  const byKeys =
    keysById.size === 0
      ? storedItems
      : storedItems.map((item) => {
          const key = keysById.get(item.id);
          return key === undefined || key === item.id ? item : { ...item, id: key };
        });
  return applyOperations(byKeys, operations, deletes);
}
