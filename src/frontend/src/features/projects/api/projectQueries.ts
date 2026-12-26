import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { type Project, type ProjectAreas, type ProjectListItem, toProject, toProjectAreas, toWorkItems, type WorkItem } from './types';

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
