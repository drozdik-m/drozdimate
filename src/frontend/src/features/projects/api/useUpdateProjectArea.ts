import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';
import type { ProjectAreaInput } from './useAddProjectArea';

export interface UpdateProjectAreaInput extends ProjectAreaInput {
  areaId: string;
  /** The area version the row was edited from */
  version: string;
}

/** `PUT /api/projects/{projectId}/areas/{areaId}`: saves a row. The answer is the whole list, which replaces the cached one */
export function useUpdateProjectArea(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ areaId, name, description, targetWorkloadShare, version }: UpdateProjectAreaInput): Promise<ProjectAreas> => {
      const { data, response } = await api.PUT('/api/projects/{projectId}/areas/{areaId}', {
        params: { path: { projectId, areaId } },
        body: { name, description, targetWorkloadShare, version },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onSuccess: (areas) => storeProjectAreas(queryClient, projectId, areas),
  });
}
