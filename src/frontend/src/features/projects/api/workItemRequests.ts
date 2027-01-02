import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { bodyOf, idempotencyHeader } from './requests';
import { toWorkItems, type DeletedWorkItems, type WorkItem, type WorkItemModuleChange } from './types';

// One function per change of the work items. Only the queue calls them, because it keeps their order.
// Each takes the idempotency key of the action, which a repeat must send again with the same content.

export type AddWorkItemBody = components['schemas']['AddWorkItemRequest'];
export type RenameWorkItemBody = components['schemas']['RenameWorkItemRequest'];
export type DescribeWorkItemBody = components['schemas']['DescribeWorkItemRequest'];
export type EstimateWorkItemBody = components['schemas']['EstimateWorkItemRequest'];
export type MoveWorkItemBody = components['schemas']['MoveWorkItemRequest'];
export type AssignModuleBody = components['schemas']['AssignModuleRequest'];
export type RestoreWorkItemModulesBody = components['schemas']['RestoreWorkItemModulesRequest'];
export type RestoreWorkItemsBody = components['schemas']['RestoreWorkItemsRequest'];

/** What an undo of a delete answered with */
export interface RestoredWorkItems {
  items: WorkItem[];
  /** The new id of every restored item by its old one */
  newIds: ReadonlyMap<string, string>;
  /** The former parent was gone or too deep, so the item is at the end of the area's top level */
  atTopLevel: boolean;
  /** An own module no longer exists, so its item came back without one */
  moduleRemoved: boolean;
}

/** `POST …/work-items`: a new item after the last one under its parent */
export async function sendAdd(projectId: string, key: string, body: AddWorkItemBody): Promise<WorkItem> {
  const result = await api.POST('/api/projects/{projectId}/work-items', { params: { path: { projectId }, header: idempotencyHeader(key) }, body });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/name` */
export async function sendRename(projectId: string, key: string, itemId: string, body: RenameWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/name', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/description` */
export async function sendDescribe(projectId: string, key: string, itemId: string, body: DescribeWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/description', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/estimate`: stores, replaces or removes the estimate */
export async function sendEstimate(projectId: string, key: string, itemId: string, body: EstimateWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/estimate', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/place`: the item moves with everything under it. Answers also with the own modules that it removed */
export async function sendMove(
  projectId: string,
  key: string,
  itemId: string,
  body: MoveWorkItemBody,
): Promise<{ item: WorkItem; moduleChanges: readonly WorkItemModuleChange[] }> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/place', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  const { item, moduleChanges } = bodyOf(result);
  return { item: toWorkItems([item])[0], moduleChanges };
}

/** `PUT …/work-items/{itemId}/module`: answers with every item whose own module changed, those below included */
export async function sendAssign(projectId: string, key: string, itemId: string, body: AssignModuleBody): Promise<readonly WorkItemModuleChange[]> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/module', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  return bodyOf(result).changes;
}

/** `PUT …/work-items/{itemId}/module/restore`: brings back own modules that an assignment or a move removed. Items that changed since then are missing in the answer */
export async function sendRestoreModules(
  projectId: string,
  key: string,
  itemId: string,
  body: RestoreWorkItemModulesBody,
): Promise<readonly WorkItemModuleChange[]> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/module/restore', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
    body,
  });
  return bodyOf(result).changes;
}

/** `POST …/work-items/{itemId}/duplicate`: answers with the copies */
export async function sendDuplicate(projectId: string, key: string, itemId: string): Promise<WorkItem[]> {
  const result = await api.POST('/api/projects/{projectId}/work-items/{itemId}/duplicate', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
  });
  return toWorkItems(bodyOf(result).items);
}

/** `DELETE …/work-items/{itemId}`: answers with the copy an undo sends back */
export async function sendDelete(projectId: string, key: string, itemId: string): Promise<DeletedWorkItems> {
  const result = await api.DELETE('/api/projects/{projectId}/work-items/{itemId}', {
    params: { path: { projectId, itemId }, header: idempotencyHeader(key) },
  });
  return bodyOf(result);
}

/** `POST …/work-items/restore`: undoes a delete. The items come back with new ids */
export async function sendRestore(projectId: string, key: string, body: RestoreWorkItemsBody): Promise<RestoredWorkItems> {
  const result = await api.POST('/api/projects/{projectId}/work-items/restore', {
    params: { path: { projectId }, header: idempotencyHeader(key) },
    body,
  });
  const { items, ids, atTopLevel, moduleRemoved } = bodyOf(result);
  return { items: toWorkItems(items), newIds: new Map(ids.map(({ oldId, newId }) => [oldId, newId])), atTopLevel, moduleRemoved };
}
