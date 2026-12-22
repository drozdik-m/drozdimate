import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { storeProjectAreas } from './storeProjectAreas';
import { type ProjectAreas, toProjectAreas } from './types';

export interface MoveProjectAreaInput {
  areaId: string;
  /** The area's new place, counted from 0 */
  toIndex: number;
  /** The list version the move was made in */
  version: string;
}

/**
 * `PUT /api/projects/{projectId}/areas/{areaId}/position`. The new order shows at once; a failure restores the
 * previous one, and a 409 also refetches the list, which someone else changed.
 */
export function useMoveProjectArea(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = projectKeys.areas(projectId);

  return useMutation({
    mutationFn: async ({ areaId, toIndex, version }: MoveProjectAreaInput): Promise<ProjectAreas> => {
      const { data, response } = await api.PUT('/api/projects/{projectId}/areas/{areaId}/position', {
        params: { path: { projectId, areaId } },
        body: { position: toIndex + 1, version },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectAreas(data);
    },
    onMutate: async ({ areaId, toIndex }) => {
      // A refetch landing now would put the old order back
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ProjectAreas>(queryKey);
      if (previous) {
        queryClient.setQueryData<ProjectAreas>(queryKey, reorder(previous, areaId, toIndex));
      }
      return { previous };
    },
    onError: async (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      if (error instanceof ApiError && error.status === 409) {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
    onSuccess: (areas) => storeProjectAreas(queryClient, projectId, areas),
  });
}

/** The list with one area moved and the positions renumbered; the list version stays until the server answers */
function reorder(areas: ProjectAreas, areaId: string, toIndex: number): ProjectAreas {
  const items = [...areas.items];
  const fromIndex = items.findIndex((item) => item.id === areaId);
  if (fromIndex < 0) {
    return areas;
  }
  const [moved] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, moved);
  return { ...areas, items: items.map((item, index) => ({ ...item, position: index + 1 })) };
}
