import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { isProjectGone } from './errors';
import { projectKeys } from './projectKeys';
import { toProject, type EstimationSettings, type Project } from './types';

/** `PUT /api/projects/{id}/estimation-settings`. Every range follows the cache at once */
export function useUpdateEstimationSettings(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: EstimationSettings): Promise<Project> => {
      const { data, response } = await api.PUT('/api/projects/{id}/estimation-settings', {
        params: { path: { id: projectId } },
        body: settings,
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProject(data);
    },
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project);
    },
    onError: (error) => {
      if (isProjectGone(error)) {
        void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
      }
    },
  });
}
