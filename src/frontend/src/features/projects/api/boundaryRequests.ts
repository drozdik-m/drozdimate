import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { bodyOf, idempotencyHeader } from './requests';
import { toBoundaries, toBoundary, type Boundary, type DeletedBoundary } from './types';

// One function per change of the boundaries. Only the queue calls them, because it keeps their order.
// Each takes the idempotency key of the action, which a repeat must send again with the same content.

export type AddBoundariesBody = components['schemas']['AddProjectBoundariesRequest'];
export type ChangeBoundaryTextBody = components['schemas']['ChangeProjectBoundaryTextRequest'];
export type DescribeBoundaryBody = components['schemas']['DescribeProjectBoundaryRequest'];
export type SetBoundarySourceBody = components['schemas']['SetProjectBoundarySourceRequest'];
export type MoveBoundaryBody = components['schemas']['MoveProjectBoundaryRequest'];
export type ChangeBoundaryTypeBody = components['schemas']['ChangeProjectBoundaryTypeRequest'];
export type AssignBoundaryBody = components['schemas']['AssignModuleRequest'];
export type RestoreBoundaryBody = components['schemas']['RestoreProjectBoundaryRequest'];

/** What an undo of a delete answered with */
export interface RestoredBoundary {
  boundary: Boundary;
  /** Its source no longer exists, so it came back without it */
  sourceRemoved: boolean;
  /** Its own module no longer exists */
  moduleRemoved: boolean;
}

const pathOf = (projectId: string, key: string, boundaryId: string) => ({ path: { projectId, boundaryId }, header: idempotencyHeader(key) });

/** `POST …/boundaries`: new boundaries after the last one of their type, all or none */
export async function sendAddBoundaries(projectId: string, key: string, body: AddBoundariesBody): Promise<Boundary[]> {
  const result = await api.POST('/api/projects/{projectId}/boundaries', { params: { path: { projectId }, header: idempotencyHeader(key) }, body });
  return toBoundaries(bodyOf(result));
}

/** `PUT …/boundaries/{boundaryId}/text` */
export async function sendChangeText(projectId: string, key: string, boundaryId: string, body: ChangeBoundaryTextBody): Promise<Boundary> {
  const result = await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/text', { params: pathOf(projectId, key, boundaryId), body });
  return toBoundary(bodyOf(result));
}

/** `PUT …/boundaries/{boundaryId}/description` */
export async function sendDescribeBoundary(projectId: string, key: string, boundaryId: string, body: DescribeBoundaryBody): Promise<Boundary> {
  const result = await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/description', { params: pathOf(projectId, key, boundaryId), body });
  return toBoundary(bodyOf(result));
}

/** `PUT …/boundaries/{boundaryId}/source`: sets, replaces or removes the source */
export async function sendSetSource(projectId: string, key: string, boundaryId: string, body: SetBoundarySourceBody): Promise<Boundary> {
  const result = await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/source', { params: pathOf(projectId, key, boundaryId), body });
  return toBoundary(bodyOf(result));
}

/** `PUT …/boundaries/{boundaryId}/place`: next to a neighbor, in any group */
export async function sendMoveBoundary(projectId: string, key: string, boundaryId: string, body: MoveBoundaryBody): Promise<void> {
  bodyOf(await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/place', { params: pathOf(projectId, key, boundaryId), body }));
}

/** `PUT …/boundaries/{boundaryId}/type`: to the end of another group */
export async function sendChangeType(projectId: string, key: string, boundaryId: string, body: ChangeBoundaryTypeBody): Promise<void> {
  bodyOf(await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/type', { params: pathOf(projectId, key, boundaryId), body }));
}

/** `PUT …/boundaries/{boundaryId}/module`: the own module, or none */
export async function sendAssignBoundary(projectId: string, key: string, boundaryId: string, body: AssignBoundaryBody): Promise<Boundary> {
  return toBoundary(bodyOf(await api.PUT('/api/projects/{projectId}/boundaries/{boundaryId}/module', { params: pathOf(projectId, key, boundaryId), body })));
}

/** `POST …/boundaries/{boundaryId}/duplicate`: answers with the copy, which follows the original */
export async function sendDuplicateBoundary(projectId: string, key: string, boundaryId: string): Promise<Boundary> {
  const result = await api.POST('/api/projects/{projectId}/boundaries/{boundaryId}/duplicate', { params: pathOf(projectId, key, boundaryId) });
  return toBoundary(bodyOf(result));
}

/** `DELETE …/boundaries/{boundaryId}`: answers with the copy an undo sends back */
export async function sendDeleteBoundary(projectId: string, key: string, boundaryId: string): Promise<DeletedBoundary> {
  return bodyOf(await api.DELETE('/api/projects/{projectId}/boundaries/{boundaryId}', { params: pathOf(projectId, key, boundaryId) }));
}

/** `POST …/boundaries/restore`: undoes a delete. The boundary comes back with a new id */
export async function sendRestoreBoundary(projectId: string, key: string, body: RestoreBoundaryBody): Promise<RestoredBoundary> {
  const result = await api.POST('/api/projects/{projectId}/boundaries/restore', { params: { path: { projectId }, header: idempotencyHeader(key) }, body });
  const { boundary, ...removed } = bodyOf(result);
  return { boundary: toBoundary(boundary), ...removed };
}
