import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { toWorkItems, type DeletedWorkItems, type WorkItem } from './types';

// One function per change of the work items. Only the queue calls them, because it keeps their order.
// Each takes the idempotency key of the action, which a repeat must send again with the same content.

export type AddWorkItemBody = components['schemas']['AddWorkItemRequest'];
export type RenameWorkItemBody = components['schemas']['RenameWorkItemRequest'];
export type DescribeWorkItemBody = components['schemas']['DescribeWorkItemRequest'];
export type EstimateWorkItemBody = components['schemas']['EstimateWorkItemRequest'];
export type MoveWorkItemBody = components['schemas']['MoveWorkItemRequest'];
export type RestoreWorkItemsBody = components['schemas']['RestoreWorkItemsRequest'];

/** What an undo of a delete answered with */
export interface RestoredWorkItems {
  items: WorkItem[];
  /** The new id of every restored item by its old one */
  newIds: ReadonlyMap<string, string>;
  /** The former parent was gone or too deep, so the item is at the end of the area's top level */
  atTopLevel: boolean;
}

const header = (key: string) => ({ 'Idempotency-Key': key });

/** The body of an answer; a failed one has thrown in the client already */
function bodyOf<T>({ data, response }: { data?: T; response: Response }): T {
  if (data === undefined) {
    throw new ApiError(response.status);
  }
  return data;
}

/** `POST …/work-items`: a new item after the last one under its parent */
export async function sendAdd(projectId: string, key: string, body: AddWorkItemBody): Promise<WorkItem> {
  const result = await api.POST('/api/projects/{projectId}/work-items', { params: { path: { projectId }, header: header(key) }, body });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/name` */
export async function sendRename(projectId: string, key: string, itemId: string, body: RenameWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/name', {
    params: { path: { projectId, itemId }, header: header(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/description` */
export async function sendDescribe(projectId: string, key: string, itemId: string, body: DescribeWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/description', {
    params: { path: { projectId, itemId }, header: header(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/estimate`: stores, replaces or removes the estimate */
export async function sendEstimate(projectId: string, key: string, itemId: string, body: EstimateWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/estimate', {
    params: { path: { projectId, itemId }, header: header(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `PUT …/work-items/{itemId}/place`: the item moves with everything under it */
export async function sendMove(projectId: string, key: string, itemId: string, body: MoveWorkItemBody): Promise<WorkItem> {
  const result = await api.PUT('/api/projects/{projectId}/work-items/{itemId}/place', {
    params: { path: { projectId, itemId }, header: header(key) },
    body,
  });
  return toWorkItems([bodyOf(result)])[0];
}

/** `POST …/work-items/{itemId}/duplicate`: answers with the copies */
export async function sendDuplicate(projectId: string, key: string, itemId: string): Promise<WorkItem[]> {
  const result = await api.POST('/api/projects/{projectId}/work-items/{itemId}/duplicate', {
    params: { path: { projectId, itemId }, header: header(key) },
  });
  return toWorkItems(bodyOf(result).items);
}

/** `DELETE …/work-items/{itemId}`: answers with the copy an undo sends back */
export async function sendDelete(projectId: string, key: string, itemId: string): Promise<DeletedWorkItems> {
  const result = await api.DELETE('/api/projects/{projectId}/work-items/{itemId}', {
    params: { path: { projectId, itemId }, header: header(key) },
  });
  return bodyOf(result);
}

/** `POST …/work-items/restore`: undoes a delete. The items come back with new ids */
export async function sendRestore(projectId: string, key: string, body: RestoreWorkItemsBody): Promise<RestoredWorkItems> {
  const result = await api.POST('/api/projects/{projectId}/work-items/restore', {
    params: { path: { projectId }, header: header(key) },
    body,
  });
  const { items, ids, atTopLevel } = bodyOf(result);
  return { items: toWorkItems(items), newIds: new Map(ids.map(({ oldId, newId }) => [oldId, newId])), atTopLevel };
}
