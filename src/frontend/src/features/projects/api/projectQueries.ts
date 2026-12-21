import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import type { Project, ProjectListItem } from './types';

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
      return data;
    },
    staleTime: 0,
  });
