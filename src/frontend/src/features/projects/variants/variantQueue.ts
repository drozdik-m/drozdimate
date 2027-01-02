import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, OutcomeUnknownError } from '@/lib/api/idempotency';
import { sendAddVariant, sendDuplicateVariant, sendIncludeModule, sendMoveVariant, sendRenameVariant } from '../api/variantRequests';
import { ChangeQueue, isNotFound, noAnswerMessage, type QueueTexts, type QueueTypes } from '../changes/changeQueue';
import type { ChangeFailure } from '../changes/pendingChange';
import { maxVariants } from '../limits';
import { quote } from '../textList/shortText';
import { insertItem, moveItem, previousOf, removeItem } from '../textList/textList';
import {
  grouping,
  isTyped,
  keysOf,
  viewVariants,
  withFailedAddsLast,
  type DeletedVariant,
  type IncludeOperation,
  type TypedOperation,
  type VariantOperation,
  type VariantsView,
} from './pendingVariants';
import type { VariantItem } from './variantItem';
import { refusalMessage, variantLimitMessage } from './variantMessages';

/** What an open input holds that is not handed to the queue yet */
export interface VariantDraft {
  kind: 'new' | 'name';
  key: string;
  baseVersion?: string;
  text: string;
}

export interface VariantQueueTypes extends QueueTypes {
  item: VariantItem;
  operation: VariantOperation;
  typed: TypedOperation;
  field: 'name';
  draft: VariantDraft;
  deleted: DeletedVariant;
  target: 'name';
}

/** What the queue keeps of a request for one stored variant. Which one is set depends on the kind of change */
interface VariantRequest {
  variantId: string;
  version?: string;
  afterId?: string | null;
}

/** The message that a copy failed replaces the one that announced it */
const duplicateMessage = (operationId: string) => `duplicate-variant-${operationId}`;

/** The changes of one project's variants. A delete is none of them, because it asks first and has no undo (018 research R-10) */
export class VariantQueue extends ChangeQueue<VariantQueueTypes> {
  protected readonly texts: QueueTexts = {
    gone: 'This variant was deleted by someone else.',
    restorePlaceGone: 'The project no longer exists.',
    changedCodes: ['VariantChanged'],
    refusal: refusalMessage,
  };

  // ---- What `ChangeQueue` asks

  /** The variants on screen, by keys */
  view(): VariantsView {
    return viewVariants(this.options.read(), this.state);
  }

  protected isTyped(operation: VariantOperation): operation is TypedOperation {
    return isTyped(operation);
  }

  protected fieldOf(): 'name' {
    return 'name';
  }

  protected override keysOf(operation: VariantOperation): readonly string[] {
    return keysOf(operation);
  }

  protected versionOf(item: VariantItem): string {
    return item.version;
  }

  protected isSameDraft(a: VariantDraft, b: VariantDraft): boolean {
    return a.text === b.text;
  }

  protected isSeen(): boolean {
    return false;
  }

  private find(key: string): VariantItem | undefined {
    return this.view().items.find(({ id }) => id === key);
  }

  // ---- Changes, called by the page

  /** Adds a variant after the last one. Returns its key */
  add(name: string): string {
    const key = createIdempotencyKey();
    this.push({ kind: 'add', id: createIdempotencyKey(), key, state: 'waiting', name });
    return key;
  }

  /** `baseVersion` is the version shown when the person started to type */
  rename(key: string, name: string, baseVersion?: string) {
    const add = this.state.operations.find((operation) => operation.kind === 'add' && operation.key === key);
    if (add?.kind === 'add' && add.request === undefined) {
      this.keepOrderOnScreen();
      this.replace({ ...add, name, state: 'waiting', failure: undefined });
      void this.run();
      return;
    }
    this.changeContent('name', key, baseVersion, (base) => ({ ...base, kind: 'rename', name }));
  }

  /** Adds or removes a module. Two quick changes of the same one become one request */
  include(key: string, moduleId: string, isIncluded: boolean) {
    if (this.find(key)?.moduleIds.includes(moduleId) === isIncluded) {
      return;
    }
    const waiting = this.state.operations.find(
      (operation): operation is IncludeOperation =>
        operation.kind === 'include' && operation.key === key && operation.moduleId === moduleId && operation.request === undefined,
    );
    if (waiting) {
      this.replace({ ...waiting, isIncluded });
      return;
    }
    this.push({ kind: 'include', id: createIdempotencyKey(), key, state: 'waiting', moduleId, isIncluded });
  }

  /** Moves a variant to an index among those on screen, by a drag */
  move(key: string, toIndex: number) {
    const items = this.view().items;
    if (!items.some(({ id }) => id === key)) {
      return;
    }
    const others = removeItem(items, key);
    const afterKey = others[toIndex - 1]?.id;
    const afterKeys = afterKey === undefined ? [] : [afterKey, ...previousOf(others, afterKey, grouping)];
    this.push({ kind: 'move', id: createIdempotencyKey(), key, state: 'waiting', afterKeys });
    this.reveal(key, 'handle');
  }

  /** Puts a copy after a variant and asks to open its name */
  duplicate(key: string) {
    const { items, statuses } = this.view();
    const original = items.find(({ id }) => id === key);
    // A second click while the first copy is being made would copy twice
    if (!original || statuses.get(key)?.isDuplicating) {
      return;
    }
    if (items.length >= maxVariants) {
      this.options.notify({ tone: 'error', title: `${quote(original.name)} was not duplicated`, description: variantLimitMessage });
      return;
    }
    const id = createIdempotencyKey();
    const copyKey = createIdempotencyKey();
    this.push({ kind: 'duplicate', id, key, state: 'waiting', copyKey });
    this.reveal(copyKey, 'name');
    this.options.notify({ tone: 'success', title: `Duplicated ${quote(original.name)}`, key: duplicateMessage(id) });
  }

  /** Adds a variant that someone else deleted again, at the end, with its modules */
  saveAsNew(key: string) {
    const item = this.find(key);
    if (!item) {
      return;
    }
    this.set({ operations: this.state.operations.filter((operation) => operation.key !== key) });
    const newKey = this.add(item.name);
    item.moduleIds.forEach((moduleId) => this.include(newKey, moduleId, true));
    this.reveal(newKey, 'handle');
  }

  override retry(key: string, field: 'name') {
    this.keepOrderOnScreen();
    super.retry(key, field);
  }

  /** New variants that were not saved are shown last. Sent again, they have to be stored last too */
  private keepOrderOnScreen() {
    this.set({ operations: withFailedAddsLast(this.state.operations) });
  }

  protected closeDrafts() {
    if (this.state.drafts.size === 0) {
      return;
    }
    const present = new Set(this.view().items.map(({ id }) => id));
    for (const [id, draft] of this.state.drafts) {
      if (draft.kind === 'name' && !present.has(draft.key)) {
        this.closeDraft(id, draft, this.goneFailure);
      }
    }
  }

  protected failedFrom({ kind, key, text, baseVersion }: VariantDraft, failure: ChangeFailure): TypedOperation | undefined {
    const lastSeen = this.lastSeen.get(key);
    const name = text.trim();
    return kind === 'new' || name === '' || !lastSeen
      ? undefined
      : { kind: 'rename', id: createIdempotencyKey(), key, state: 'failed', failure, baseVersion, lastSeen, name };
  }

  // ---- Sending

  protected requestFor(operation: VariantOperation): unknown {
    if (operation.kind === 'add') {
      return { name: operation.name };
    }
    const variantId = this.idOf(operation.key);
    if (variantId === undefined) {
      return undefined;
    }
    switch (operation.kind) {
      case 'rename': {
        const version = this.currentVersion(operation.baseVersion) ?? this.options.read().find(({ id }) => id === variantId)?.version;
        return version === undefined ? undefined : ({ variantId, version } satisfies VariantRequest);
      }
      case 'move':
        return { variantId, afterId: operation.afterKeys.map((key) => this.idOf(key)).find((id) => id !== undefined) ?? null } satisfies VariantRequest;
      default:
        return { variantId } satisfies VariantRequest;
    }
  }

  protected async request(operation: VariantOperation) {
    const { projectId } = this.options;
    const { id, key } = operation;
    if (operation.kind === 'add') {
      const added = await sendAddVariant(projectId, id, operation.name);
      this.link(added.id, key);
      await this.store((items) => [...removeItem(items, added.id), added]);
      return;
    }

    const { variantId, version = '', afterId = null } = operation.request as VariantRequest;
    const put = (answer: VariantItem) => this.store((items) => items.map((item) => (item.id === variantId ? answer : item)));
    switch (operation.kind) {
      case 'rename': {
        const answer = await sendRenameVariant(projectId, id, variantId, operation.name, version);
        this.followVersion(version, answer.version);
        await put(answer);
        break;
      }
      case 'include':
        await put(await sendIncludeModule(projectId, id, variantId, operation.moduleId, operation.isIncluded));
        break;
      case 'move':
        await sendMoveVariant(projectId, id, variantId, afterId);
        await this.store((items) => moveItem(items, variantId, undefined, afterId === null ? [] : [afterId], grouping));
        break;
      case 'duplicate': {
        const copy = await sendDuplicateVariant(projectId, id, variantId);
        this.link(copy.id, operation.copyKey);
        await this.store((items) => insertItem(removeItem(items, copy.id), copy, [variantId], grouping));
        break;
      }
      default:
        throw new Error('The queue deletes no variant.');
    }
  }

  // ---- Failures

  protected failPlaced(operation: VariantOperation, error: unknown) {
    const item = this.find(operation.key);
    const name = item ? quote(item.name) : 'The variant';
    const description =
      error instanceof OutcomeUnknownError ? `${noAnswerMessage} Try again.` : isNotFound(error) ? 'It no longer exists.' : this.texts.refusal(error);

    if (operation.kind === 'duplicate') {
      this.keepNameOfCopy(operation.copyKey);
      this.options.notify({ tone: 'error', title: `${name} was not duplicated`, description, key: duplicateMessage(operation.id) });
      return;
    }
    if (operation.kind === 'include') {
      if (error instanceof ApiError && error.code === 'ModuleNotFound') {
        this.modules?.reload();
      }
      this.options.notify({ tone: 'error', title: `The modules of ${name} were not changed`, description });
      return;
    }
    this.options.notify({ tone: 'error', title: `${name} was not moved`, description });
  }

  /** A copy that could not be made has no card any more. The name typed for it stays, to be saved as a new variant */
  private keepNameOfCopy(copyKey: string) {
    const failure: ChangeFailure = { reason: 'missing', message: 'The copy could not be made.' };
    this.set({
      operations: this.state.operations
        // Its modules cannot be changed any more
        .filter((operation) => operation.key !== copyKey || isTyped(operation))
        .map((operation) => (operation.key === copyKey ? { ...operation, state: 'failed', failure } : operation)),
    });
    for (const [id, draft] of this.state.drafts) {
      if (draft.key === copyKey) {
        this.closeDraft(id, draft, failure);
      }
    }
  }
}
