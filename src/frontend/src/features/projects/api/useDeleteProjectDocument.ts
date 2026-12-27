import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { storeProjectDocuments } from './storeProjectDocuments';
import { type ProjectDocuments, toProjectDocuments } from './types';

export interface DeleteProjectDocumentInput {
  documentId: string;
  /** The version of the texts the person saw when deciding to delete the document */
  version: string;
}

/**
 * `DELETE /api/projects/{projectId}/documents/{documentId}`. The answer is the remaining list, which replaces the cached one.
 * The page that shows the document drops it from the cache when it closes; earlier, it would load it again and get a 404.
 */
export function useDeleteProjectDocument(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ documentId, version }: DeleteProjectDocumentInput): Promise<ProjectDocuments> => {
      const { data, response } = await api.DELETE('/api/projects/{projectId}/documents/{documentId}', {
        params: { path: { projectId, documentId }, query: { version } },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectDocuments(data);
    },
    onSuccess: (documents) => storeProjectDocuments(queryClient, projectId, documents),
    // Those with this document as their source lost it, also when it was deleted already or the answer is missing
    onSettled: () => void queryClient.invalidateQueries({ queryKey: projectKeys.boundaries(projectId) }),
  });
}
