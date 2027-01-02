import { toRiskContent, type DeletedRisk, type Risk } from '../api';
import {
  sendAddRisks,
  sendAssignRisk,
  sendChangeRiskText,
  sendDeleteRisk,
  sendDescribeRisk,
  sendDuplicateRisk,
  sendLinkRiskToBoundary,
  sendLinkRiskToWorkItem,
  sendMoveRisk,
  sendNoteRiskResponse,
  sendRateRisk,
  sendRespondToRisk,
  sendRestoreRisk,
  sendSetRiskImpactMh,
  type AssignRiskBody,
  type ChangeRiskTextBody,
  type DescribeRiskBody,
  type LinkRiskToBoundaryBody,
  type LinkRiskToWorkItemBody,
  type RateRiskBody,
  type RespondToRiskBody,
  type SetRiskImpactMhBody,
} from '../api/riskRequests';
import type { ChangeQueueOptions } from '../changes/changeQueue';
import { riskImpactMhSchema, riskTextSchema } from '../schemas';
import type { ChooseOperation, EditOperation, TypedOperation } from '../textList/pendingTexts';
import { TextListQueue, type TextListWords } from '../textList/textListQueue';
import { followsMessage } from '../variants/assignMessages';
import { riskRules, type RiskField, type RiskListTypes } from './pendingRisks';
import { lostLinksMessage, refusalMessage } from './riskMessages';
import type { RiskRating, RiskResponse } from './riskScales';

/** A list whose entries risks are linked to */
export interface LinkedEntries {
  /** The id an entry has now. An undo of this visit gave it a new one */
  currentIdOf: (id: string) => string;
  /** Fetches the entries again, after one turned out to be gone */
  refetch: () => void;
}

/** The work items, whose modules linked risks follow */
export interface LinkedWorkItems extends LinkedEntries {
  /** Loads the work items again and names the one whose module a risk linked to this one follows, `undefined` when there is none */
  moduleSourceOf: (id: string) => Promise<string | undefined>;
}

export interface RiskQueueOptions extends ChangeQueueOptions<Risk> {
  workItems: LinkedWorkItems;
  boundaries: LinkedEntries;
}

/** Sends one value of a risk with the version it is based on */
type SendValue = (projectId: string, operationId: string, riskId: string, body: never) => Promise<Risk>;

/** How each value of a risk is sent. The body holds the value under its name, and the version */
const senders: Readonly<Partial<Record<string, SendValue>>> = {
  text: (...args: [string, string, string, ChangeRiskTextBody]) => sendChangeRiskText(...args),
  description: (...args: [string, string, string, DescribeRiskBody]) => sendDescribeRisk(...args),
  rating: (...args: [string, string, string, RateRiskBody]) => sendRateRisk(...args),
  impactMh: (...args: [string, string, string, SetRiskImpactMhBody]) => sendSetRiskImpactMh(...args),
  response: (...args: [string, string, string, RespondToRiskBody]) => sendRespondToRisk(...args),
  responseNote: (projectId: string, operationId: string, riskId: string, { responseNote, version }: Pick<Risk, 'responseNote' | 'version'>) =>
    sendNoteRiskResponse(projectId, operationId, riskId, { note: responseNote, version }),
  workItemId: (...args: [string, string, string, LinkRiskToWorkItemBody]) => sendLinkRiskToWorkItem(...args),
  boundaryId: (...args: [string, string, string, LinkRiskToBoundaryBody]) => sendLinkRiskToBoundary(...args),
};

/** The changes of one project's risks */
export class RiskQueue extends TextListQueue<RiskListTypes> {
  protected readonly texts: TextListWords = {
    noun: 'risk',
    choices: { rating: 'rating', response: 'response', workItemId: 'work item', boundaryId: 'boundary' },
    gone: 'This risk was deleted by someone else.',
    restorePlaceGone: 'The project no longer exists.',
    changedCodes: ['RiskChanged'],
    refusal: refusalMessage,
  };
  protected readonly rules = riskRules;
  private readonly workItems: LinkedWorkItems;
  private readonly boundaries: LinkedEntries;

  constructor({ workItems, boundaries, ...options }: RiskQueueOptions) {
    super(options);
    this.workItems = workItems;
    this.boundaries = boundaries;
  }

  protected problemOf(text: string) {
    return riskTextSchema.safeParse(text).error?.issues[0]?.message;
  }

  // ---- Changes, called by the page

  /** Stores the picked cell of the matrix, or removes the rating with `null` */
  rate(key: string, rating: RiskRating | null) {
    const current = this.find(key)?.rating;
    if (rating?.likelihood !== current?.likelihood || rating?.impact !== current?.impact) {
      this.choose(key, 'rating', { rating });
    }
  }

  /** Stores the known impact in man-hours, or removes it with `null` */
  setImpactMh(key: string, impactMh: number | null, baseVersion?: string) {
    this.edit('impactMh', key, { impactMh }, baseVersion);
  }

  respond(key: string, response: RiskResponse | null) {
    this.choose(key, 'response', { response });
  }

  noteResponse(key: string, responseNote: string, baseVersion?: string) {
    this.edit('responseNote', key, { responseNote }, baseVersion);
  }

  linkWorkItem(key: string, workItemId: string | null) {
    this.choose(key, 'workItemId', { workItemId });
  }

  linkBoundary(key: string, boundaryId: string | null) {
    this.choose(key, 'boundaryId', { boundaryId });
  }

  protected copyValues(newKey: string, { rating, impactMh, response, responseNote, workItemId, boundaryId, moduleId }: Risk) {
    this.rate(newKey, rating);
    if (impactMh !== null) {
      this.setImpactMh(newKey, impactMh);
    }
    this.respond(newKey, response);
    if (responseNote !== '') {
      this.noteResponse(newKey, responseNote);
    }
    this.linkWorkItem(newKey, workItemId);
    this.linkBoundary(newKey, boundaryId);
    this.assign(newKey, moduleId);
  }

  protected override changeFrom(field: RiskField, text: string): Partial<Risk> | undefined {
    if (field === 'impactMh') {
      // Only a number can be sent again later
      const { success, data } = riskImpactMhSchema.safeParse(text);
      return success ? { impactMh: data } : undefined;
    }
    return super.changeFrom(field, text);
  }

  protected override isSeen(operation: TypedOperation<RiskListTypes>, restored: Risk): boolean {
    return (
      super.isSeen(operation, restored) &&
      operation.kind !== 'add' &&
      restored.impactMh === operation.lastSeen.impactMh &&
      restored.responseNote === operation.lastSeen.responseNote
    );
  }

  // ---- Sending

  protected sendAdd(operationId: string, _group: undefined, texts: readonly string[]) {
    return sendAddRisks(this.options.projectId, operationId, { texts: [...texts] });
  }

  protected sendContent(operationId: string, riskId: string, operation: EditOperation<RiskListTypes> | ChooseOperation<RiskListTypes>, version: string) {
    const name = operation.kind === 'edit' ? operation.field : operation.property;
    const send = senders[name];
    if (!send) {
      throw new Error(`Nothing sends the ${name} of a risk.`);
    }
    return send(this.options.projectId, operationId, riskId, { ...operation.change, version } as never);
  }

  protected sendMove(operationId: string, riskId: string, _group: undefined, afterRiskId: string | null) {
    return sendMoveRisk(this.options.projectId, operationId, riskId, { afterRiskId });
  }

  protected override sendAssign(operationId: string, riskId: string, body: AssignRiskBody) {
    return sendAssignRisk(this.options.projectId, operationId, riskId, body);
  }

  protected sendDuplicate(operationId: string, riskId: string) {
    return sendDuplicateRisk(this.options.projectId, operationId, riskId);
  }

  protected sendRemove(operationId: string, riskId: string) {
    return sendDeleteRisk(this.options.projectId, operationId, riskId);
  }

  protected readCopy(copy: DeletedRisk) {
    return { content: toRiskContent(copy), previousIds: copy.previousRiskIds };
  }

  protected override withCurrentLinks({ workItemId, boundaryId, ...copy }: DeletedRisk): DeletedRisk {
    return {
      ...copy,
      workItemId: workItemId && this.workItems.currentIdOf(workItemId),
      boundaryId: boundaryId && this.boundaries.currentIdOf(boundaryId),
    };
  }

  protected async sendRestore(operationId: string, copy: DeletedRisk, previousIds: readonly string[]) {
    const { risk, workItemRemoved, boundaryRemoved, moduleRemoved } = await sendRestoreRisk(this.options.projectId, operationId, {
      ...copy,
      previousRiskIds: [...previousIds],
    });
    return { item: risk, description: lostLinksMessage(workItemRemoved, boundaryRemoved, moduleRemoved) };
  }

  protected requestOwn() {
    return Promise.resolve();
  }

  // ---- Failures

  /** Only the latest lists tell which work item the risk follows */
  protected override async assignRefusal(key: string, code: string | undefined) {
    if (code !== 'RiskFollowsWorkItem') {
      return undefined;
    }
    await this.refresh().catch(() => undefined);
    const workItemId = this.find(key)?.workItemId;
    const source = workItemId ? await this.workItems.moduleSourceOf(workItemId) : undefined;
    return source === undefined ? undefined : followsMessage(source);
  }

  protected override onChoiceRefused(code: string | undefined) {
    if (code === 'RiskWorkItemNotFound') {
      this.workItems.refetch();
    } else if (code === 'RiskBoundaryNotFound') {
      this.boundaries.refetch();
    }
  }
}
