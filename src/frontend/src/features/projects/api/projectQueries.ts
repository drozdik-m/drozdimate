import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { ModuleItem } from '../variants/moduleItem';
import type { VariantItem } from '../variants/variantItem';
import { projectKeys } from './projectKeys';
import {
  type Boundary,
  type Project,
  type ProjectAreas,
  type ProjectDocument,
  type ProjectDocuments,
  type ProjectListItem,
  type Risk,
  toBoundaries,
  toModules,
  toVariants,
  toProject,
  toProjectAreas,
  toProjectDocument,
  toProjectDocuments,
  toRisks,
  toWorkItems,
  type WorkItem,
} from './types';

/** `GET /api/projects`: the signed-in person's projects, sorted by the server */
export const projectListQuery = queryOptions({
  queryKey: projectKeys.list(),
  queryFn: async ({ signal }): Promise<ProjectListItem[]> => {
    const { data, response } = await api.GET('/api/projects', { signal });
    if (!data) {
      throw new ApiError(response.status);
    }
    return data;
  },
});

/**
 * `GET /api/projects/{id}`. A 404 (unknown, deleted or not a member) throws `ApiError` with status 404.
 * Stale at once, so coming back to a project refetches it.
 */
export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.detail(id),
    queryFn: async ({ signal }): Promise<Project> => {
      const { data, response } = await api.GET('/api/projects/{id}', { params: { path: { id } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProject(data);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/areas`: the areas in their order, with the list version and the share total.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectAreasQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.areas(projectId),
    queryFn: async ({ signal }): Promise<ProjectAreas> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/areas', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/work-items`: the items of every area, siblings in their order.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectWorkItemsQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.workItems(projectId),
    queryFn: async ({ signal }): Promise<WorkItem[]> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/work-items', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toWorkItems(data.items);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/boundaries`: the boundaries of every type, each type in its order.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectBoundariesQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.boundaries(projectId),
    queryFn: async ({ signal }): Promise<readonly Boundary[]> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/boundaries', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toBoundaries(data);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/risks`: the risks in their order.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectRisksQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.risks(projectId),
    queryFn: async ({ signal }): Promise<readonly Risk[]> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/risks', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toRisks(data);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/modules`: the modules in their order.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectModulesQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.modules(projectId),
    queryFn: async ({ signal }): Promise<readonly ModuleItem[]> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/modules', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toModules(data);
    },
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/variants`: the variants in their order.
 * A 404 throws `ApiError` with status 404. Stale at once, so coming back to the section refetches it.
 */
export const projectVariantsQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.variants(projectId),
    queryFn: async ({ signal }): Promise<readonly VariantItem[]> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/variants', { params: { path: { projectId } }, signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toVariants(data);
    },
    staleTime: 0,
  });

/** Reads the documents of a project past the cache */
export async function loadProjectDocuments(projectId: string, signal?: AbortSignal): Promise<ProjectDocuments> {
  const { data, response } = await api.GET('/api/projects/{projectId}/documents', { params: { path: { projectId } }, signal });
  if (!data) {
    throw new ApiError(response.status);
  }
  return toProjectDocuments(data);
}

/**
 * `GET /api/projects/{projectId}/documents`: the documents in their order, without their contents.
 * A 404 throws `ApiError` with status 404. Stale at once, so every page of the section refetches it.
 */
export const projectDocumentsQuery = (projectId: string) =>
  queryOptions({
    queryKey: projectKeys.documentList(projectId),
    queryFn: ({ signal }) => loadProjectDocuments(projectId, signal),
    staleTime: 0,
  });

/**
 * `GET /api/projects/{projectId}/documents/{documentId}`: one document with its content.
 * A 404 throws `ApiError` with status 404: the document is gone, or the whole project is.
 */
export const projectDocumentQuery = (projectId: string, documentId: string) =>
  queryOptions({
    queryKey: projectKeys.document(projectId, documentId),
    queryFn: async ({ signal }): Promise<ProjectDocument> => {
      const { data, response } = await api.GET('/api/projects/{projectId}/documents/{documentId}', {
        params: { path: { projectId, documentId } },
        signal,
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectDocument(data);
    },
    staleTime: 0,
  });
