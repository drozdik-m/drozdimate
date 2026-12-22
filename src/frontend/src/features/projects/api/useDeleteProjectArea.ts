import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';

export interface DeleteProjectAreaInput {
  areaId: string;
  /** The area version the person saw when deciding to delete it */
  version: string;
}

/** `DELETE /api/projects/{projectId}/areas/{areaId}?version=`. The answer is the remaining list, which replaces the cached one */
export function useDeleteProjectArea(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ areaId, version }: DeleteProjectAreaInput): Promise<ProjectAreas> => {
      const { data, response } = await api.DELETE('/api/projects/{projectId}/areas/{areaId}', {
        params: { path: { projectId, areaId }, query: { version } },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onSuccess: (areas) => storeProjectAreas(queryClient, projectId, areas),
  });
}
