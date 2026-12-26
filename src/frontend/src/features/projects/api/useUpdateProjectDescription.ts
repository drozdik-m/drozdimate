import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { type Project, toProject } from './types';

export interface UpdateProjectDescriptionInput {
  description: string;
  /** The version the text was edited from */
  version: string;
}

/** `PUT /api/projects/{id}/description`. The saved project replaces the cached one, new version included */
export function useUpdateProjectDescription(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ description, version }: UpdateProjectDescriptionInput): Promise<Project> => {
      const { data, response } = await api.PUT('/api/projects/{id}/description', {
        params: { path: { id: projectId } },
        body: { description, version },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProject(data);
    },
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project);
    },
  });
}
