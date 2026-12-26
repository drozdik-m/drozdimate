import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { type Project, toProject } from './types';

export interface RenameProjectInput {
  name: string;
  /** The version the name was edited from */
  version: string;
}

/** `PUT /api/projects/{id}/name`. The heading follows the cache at once; the list is fetched again */
export function useRenameProject(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, version }: RenameProjectInput): Promise<Project> => {
      const { data, response } = await api.PUT('/api/projects/{id}/name', {
        params: { path: { id: projectId } },
        body: { name, version },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProject(data);
    },
    onSuccess: async (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project);
      await queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}
