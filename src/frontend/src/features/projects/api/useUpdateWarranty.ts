import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { isProjectGone } from './errors';
import { projectKeys } from './projectKeys';
import { toProject, type Project, type Warranty } from './types';

/** `PUT /api/projects/{id}/warranty` */
export function useUpdateWarranty(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ percent, version }: Warranty): Promise<Project> => {
      const { data, response } = await api.PUT('/api/projects/{id}/warranty', {
        params: { path: { id: projectId } },
        body: { warranty: percent, version },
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
