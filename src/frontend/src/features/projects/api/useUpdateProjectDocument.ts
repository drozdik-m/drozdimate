import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { storeProjectDocument } from './storeProjectDocuments';
import { type ProjectDocumentListItem, toProjectDocumentItem } from './types';
import type { ProjectDocumentInput } from './useAddProjectDocument';

export interface UpdateProjectDocumentInput extends ProjectDocumentInput {
  documentId: string;
  /** The version the texts were edited from */
  version: string;
}

/** `PUT /api/projects/{projectId}/documents/{documentId}`: the four texts together. After a failure the list is loaded again, as when a name is taken */
export function useUpdateProjectDocument(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ documentId, ...body }: UpdateProjectDocumentInput): Promise<ProjectDocumentListItem> => {
      const { data, response } = await api.PUT('/api/projects/{projectId}/documents/{documentId}', {
        params: { path: { projectId, documentId } },
        body,
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectDocumentItem(data);
    },
    onSuccess: (item, { content }) => storeProjectDocument(queryClient, projectId, item, content),
    onError: () => void queryClient.invalidateQueries({ queryKey: projectKeys.documentList(projectId) }),
  });
}
