import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { AreaTemplateArea } from '../areaTemplates';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';

/**
 * `POST /api/projects/{projectId}/areas/setup`: the first areas of a project without areas, such as a template's.
 * The answer is the whole list, which replaces the cached one.
 */
export function useSetUpProjectAreas(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (areas: readonly AreaTemplateArea[]): Promise<ProjectAreas> => {
      const { data, response } = await api.POST('/api/projects/{projectId}/areas/setup', {
        params: { path: { projectId } },
        body: { areas: areas.map(({ name, description, targetWorkloadShare }) => ({ name, description, targetWorkloadShare })) },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onSuccess: (areas) => storeProjectAreas(queryClient, projectId, areas),
  });
}
