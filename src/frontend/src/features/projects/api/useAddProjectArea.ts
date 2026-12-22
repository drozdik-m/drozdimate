import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';

/** The content of one area as a person enters it */
export interface ProjectAreaInput {
  name: string;
  description: string;
  /** Whole percent */
  targetWorkloadShare: number;
}

/** `POST /api/projects/{projectId}/areas`: one area at the end. The answer is the whole list, which replaces the cached one */
export function useAddProjectArea(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, description, targetWorkloadShare }: ProjectAreaInput): Promise<ProjectAreas> => {
      const { data, response } = await api.POST('/api/projects/{projectId}/areas', {
        params: { path: { projectId } },
        body: { name, description, targetWorkloadShare },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onSuccess: (areas) => storeProjectAreas(queryClient, projectId, areas),
  });
}
