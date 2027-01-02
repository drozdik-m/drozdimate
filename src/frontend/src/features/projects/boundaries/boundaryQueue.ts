import { createIdempotencyKey } from '@/lib/api/idempotency';
import type { Boundary, BoundaryType, DeletedBoundary } from '../api';
import {
  sendAddBoundaries,
  sendAssignBoundary,
  sendChangeText,
  sendChangeType,
  sendDeleteBoundary,
  sendDescribeBoundary,
  sendDuplicateBoundary,
  sendMoveBoundary,
  sendRestoreBoundary,
  sendSetSource,
  type AssignBoundaryBody,
  type ChangeBoundaryTextBody,
  type DescribeBoundaryBody,
  type SetBoundarySourceBody,
} from '../api/boundaryRequests';
import type { ChangeQueueOptions } from '../changes/changeQueue';
import { boundaryTextSchema } from '../schemas';
import type { ChooseOperation, EditOperation, TextOperation } from '../textList/pendingTexts';
import { quote } from '../textList/shortText';
import { TextListQueue, type TextListWords } from '../textList/textListQueue';
import { changeBoundaryType } from './boundaryList';
import { lostPartsMessage, refusalMessage } from './boundaryMessages';
import { textsOf } from './boundaryTypes';
import { boundaryRules, type BoundaryListTypes, type ChangeTypeOperation } from './pendingBoundaries';

export interface BoundaryQueueOptions extends ChangeQueueOptions<Boundary> {
  /** Fetches the documents again, after a source turned out to be gone */
  refetchDocuments: () => void;
}

/** Messages about moves from the menu replace each other, so they never pile up over the list */
const moveMessage = 'move';

/** The changes of one project's boundaries */
export class BoundaryQueue extends TextListQueue<BoundaryListTypes> {
  protected readonly texts: TextListWords = {
    noun: 'boundary',
    choices: { sourceDocumentId: 'source' },
    gone: 'This boundary was deleted by someone else.',
    restorePlaceGone: 'The project no longer exists.',
    changedCodes: ['BoundaryChanged'],
    refusal: refusalMessage,
  };
  protected readonly rules = boundaryRules;
  private readonly refetchDocuments: () => void;
  /** The last move from the menu, whose message may still be shown */
  private lastMenuMove?: string;

  constructor({ refetchDocuments, ...options }: BoundaryQueueOptions) {
    super(options);
    this.refetchDocuments = refetchDocuments;
  }

  protected problemOf(text: string) {
    return boundaryTextSchema.safeParse(text).error?.issues[0]?.message;
  }

  // ---- Changes, called by the page

  /** Sets the source, or removes it with `null` */
  setSource(key: string, sourceDocumentId: string | null) {
    this.choose(key, 'sourceDocumentId', { sourceDocumentId });
  }

  /** Moves a boundary to the end of another group, from its menu. The page keeps the focus in the old group (010 research R-13) */
  changeType(key: string, type: BoundaryType) {
    const boundary = this.find(key);
    if (!boundary || boundary.type === type) {
      return;
    }
    const id = createIdempotencyKey();
    this.lastMenuMove = id;
    this.push({ kind: 'type', id, key, state: 'waiting', type });
    this.options.notify({ tone: 'success', title: `Moved to ${textsOf(type).heading}`, description: quote(boundary.text), key: moveMessage });
  }

  protected copyValues(newKey: string, { sourceDocumentId, moduleId }: Boundary) {
    this.setSource(newKey, sourceDocumentId);
    this.assign(newKey, moduleId);
  }

  // ---- Sending

  protected sendAdd(operationId: string, type: BoundaryType, texts: readonly string[]) {
    return sendAddBoundaries(this.options.projectId, operationId, { type, texts: [...texts] });
  }

  protected sendContent(
    operationId: string,
    boundaryId: string,
    operation: EditOperation<BoundaryListTypes> | ChooseOperation<BoundaryListTypes>,
    version: string,
  ) {
    const { projectId } = this.options;
    const body = { ...operation.change, version };
    if (operation.kind === 'choose') {
      return sendSetSource(projectId, operationId, boundaryId, body as SetBoundarySourceBody);
    }
    return operation.field === 'text'
      ? sendChangeText(projectId, operationId, boundaryId, body as ChangeBoundaryTextBody)
      : sendDescribeBoundary(projectId, operationId, boundaryId, body as DescribeBoundaryBody);
  }

  protected sendMove(operationId: string, boundaryId: string, type: BoundaryType, afterBoundaryId: string | null) {
    return sendMoveBoundary(this.options.projectId, operationId, boundaryId, { type, afterBoundaryId });
  }

  protected override sendAssign(operationId: string, boundaryId: string, body: AssignBoundaryBody) {
    return sendAssignBoundary(this.options.projectId, operationId, boundaryId, body);
  }

  protected sendDuplicate(operationId: string, boundaryId: string) {
    return sendDuplicateBoundary(this.options.projectId, operationId, boundaryId);
  }

  protected sendRemove(operationId: string, boundaryId: string) {
    return sendDeleteBoundary(this.options.projectId, operationId, boundaryId);
  }

  protected readCopy({ previousBoundaryIds, type, text, description, sourceDocumentId, moduleId }: DeletedBoundary) {
    return { content: { type, text, description, sourceDocumentId, moduleId }, previousIds: previousBoundaryIds };
  }

  protected override withCurrentLinks({ linkedRiskIds, ...copy }: DeletedBoundary): DeletedBoundary {
    return { ...copy, linkedRiskIds: linkedRiskIds.map((id) => this.linkedFrom?.currentIdOf(id) ?? id) };
  }

  protected async sendRestore(operationId: string, copy: DeletedBoundary, previousIds: readonly string[]) {
    const { boundary, sourceRemoved, moduleRemoved } = await sendRestoreBoundary(this.options.projectId, operationId, { ...copy, previousBoundaryIds: [...previousIds] });
    return { item: boundary, description: lostPartsMessage(sourceRemoved, moduleRemoved) };
  }

  protected async requestOwn({ id, type }: ChangeTypeOperation, boundaryId: string) {
    await sendChangeType(this.options.projectId, id, boundaryId, { type });
    await this.store((boundaries) => changeBoundaryType(boundaries, boundaryId, type));
  }

  // ---- Failures

  protected override onChoiceRefused(code: string | undefined) {
    if (code === 'BoundarySourceNotFound') {
      this.refetchDocuments();
    }
  }

  protected override noticeKeyOf({ id }: TextOperation<BoundaryListTypes>) {
    return id === this.lastMenuMove ? moveMessage : undefined;
  }
}
