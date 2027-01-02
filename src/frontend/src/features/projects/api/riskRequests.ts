import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { bodyOf, idempotencyHeader } from './requests';
import { toRisk, toRisks, type DeletedRisk, type Risk } from './types';

// One function per change of the risks. Only the queue calls them, because it keeps their order.
// Each takes the idempotency key of the action, which a repeat must send again with the same content.

export type AddRisksBody = components['schemas']['AddProjectRisksRequest'];
export type ChangeRiskTextBody = components['schemas']['ChangeProjectRiskTextRequest'];
export type DescribeRiskBody = components['schemas']['DescribeProjectRiskRequest'];
export type RateRiskBody = components['schemas']['RateProjectRiskRequest'];
export type SetRiskImpactMhBody = components['schemas']['SetProjectRiskImpactMhRequest'];
export type RespondToRiskBody = components['schemas']['RespondToProjectRiskRequest'];
export type NoteRiskResponseBody = components['schemas']['NoteProjectRiskResponseRequest'];
export type LinkRiskToWorkItemBody = components['schemas']['LinkProjectRiskToWorkItemRequest'];
export type LinkRiskToBoundaryBody = components['schemas']['LinkProjectRiskToBoundaryRequest'];
export type MoveRiskBody = components['schemas']['MoveProjectRiskRequest'];
export type AssignRiskBody = components['schemas']['AssignModuleRequest'];
export type RestoreRiskBody = components['schemas']['RestoreProjectRiskRequest'];

/** What an undo of a delete answered with */
export interface RestoredRisk {
  risk: Risk;
  /** The linked entry no longer exists, so the risk came back without it */
  workItemRemoved: boolean;
  boundaryRemoved: boolean;
  /** Its own module no longer exists */
  moduleRemoved: boolean;
}

const pathOf = (projectId: string, key: string, riskId: string) => ({ path: { projectId, riskId }, header: idempotencyHeader(key) });

/** `POST …/risks`: new risks after the last one, all or none */
export async function sendAddRisks(projectId: string, key: string, body: AddRisksBody): Promise<Risk[]> {
  const result = await api.POST('/api/projects/{projectId}/risks', { params: { path: { projectId }, header: idempotencyHeader(key) }, body });
  return toRisks(bodyOf(result));
}

/** `PUT …/risks/{riskId}/text` */
export async function sendChangeRiskText(projectId: string, key: string, riskId: string, body: ChangeRiskTextBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/text', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/description` */
export async function sendDescribeRisk(projectId: string, key: string, riskId: string, body: DescribeRiskBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/description', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/rating`: the picked cell, or none */
export async function sendRateRisk(projectId: string, key: string, riskId: string, body: RateRiskBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/rating', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/impact-mh`: the known impact, or none */
export async function sendSetRiskImpactMh(projectId: string, key: string, riskId: string, body: SetRiskImpactMhBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/impact-mh', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/response`: the chosen response, or none */
export async function sendRespondToRisk(projectId: string, key: string, riskId: string, body: RespondToRiskBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/response', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/response-note` */
export async function sendNoteRiskResponse(projectId: string, key: string, riskId: string, body: NoteRiskResponseBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/response-note', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/work-item`: the linked work item, or none */
export async function sendLinkRiskToWorkItem(projectId: string, key: string, riskId: string, body: LinkRiskToWorkItemBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/work-item', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/boundary`: the linked boundary, or none */
export async function sendLinkRiskToBoundary(projectId: string, key: string, riskId: string, body: LinkRiskToBoundaryBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/boundary', { params: pathOf(projectId, key, riskId), body })));
}

/** `PUT …/risks/{riskId}/place`: next to a neighbor */
export async function sendMoveRisk(projectId: string, key: string, riskId: string, body: MoveRiskBody): Promise<void> {
  bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/place', { params: pathOf(projectId, key, riskId), body }));
}

/** `PUT …/risks/{riskId}/module`: the own module, or none */
export async function sendAssignRisk(projectId: string, key: string, riskId: string, body: AssignRiskBody): Promise<Risk> {
  return toRisk(bodyOf(await api.PUT('/api/projects/{projectId}/risks/{riskId}/module', { params: pathOf(projectId, key, riskId), body })));
}

/** `POST …/risks/{riskId}/duplicate`: answers with the copy, which follows the original */
export async function sendDuplicateRisk(projectId: string, key: string, riskId: string): Promise<Risk> {
  return toRisk(bodyOf(await api.POST('/api/projects/{projectId}/risks/{riskId}/duplicate', { params: pathOf(projectId, key, riskId) })));
}

/** `DELETE …/risks/{riskId}`: answers with the copy an undo sends back */
export async function sendDeleteRisk(projectId: string, key: string, riskId: string): Promise<DeletedRisk> {
  return bodyOf(await api.DELETE('/api/projects/{projectId}/risks/{riskId}', { params: pathOf(projectId, key, riskId) }));
}

/** `POST …/risks/restore`: undoes a delete. The risk comes back with a new id */
export async function sendRestoreRisk(projectId: string, key: string, body: RestoreRiskBody): Promise<RestoredRisk> {
  const result = await api.POST('/api/projects/{projectId}/risks/restore', { params: { path: { projectId }, header: idempotencyHeader(key) }, body });
  const { risk, ...removed } = bodyOf(result);
  return { risk: toRisk(risk), ...removed };
}
