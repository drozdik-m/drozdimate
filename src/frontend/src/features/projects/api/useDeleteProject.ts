import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';

/**
 * `DELETE /api/projects/{id}`. The list is fetched again at once.
 * Call `forget` once the project's page is gone: dropping the cached project while the page still shows it
 * would make the page fetch the deleted project again.
 */
export function useDeleteProject(projectId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (): Promise<void> => {
      const { response } = await api.DELETE('/api/projects/{id}', { params: { path: { id: projectId } } });
      if (!response.ok) {
        throw new ApiError(response.status);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.list() }),
  });

  const forget = useCallback(() => queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) }), [queryClient, projectId]);

  return { ...mutation, forget };
}
