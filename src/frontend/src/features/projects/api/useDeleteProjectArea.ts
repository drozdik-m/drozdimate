import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';

export interface DeleteProjectAreaInput {
  areaId: string;
  /** The area version the person saw when deciding to delete it */
  version: string;
  /** How many work items the person agreed to delete with it; more than that are refused with 409 */
  workItemCount: number;
}

/** `DELETE /api/projects/{projectId}/areas/{areaId}`. The answer is the remaining list, which replaces the cached one; the area's work items are gone too, and so are the links of risks to them */
export function useDeleteProjectArea(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ areaId, version, workItemCount }: DeleteProjectAreaInput): Promise<ProjectAreas> => {
      const { data, response } = await api.DELETE('/api/projects/{projectId}/areas/{areaId}', {
        params: { path: { projectId, areaId }, query: { version, workItemCount } },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onSuccess: async (areas) => {
      await storeProjectAreas(queryClient, projectId, areas);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.workItems(projectId) }),
        queryClient.invalidateQueries({ queryKey: projectKeys.risks(projectId) }),
      ]);
    },
  });
}
