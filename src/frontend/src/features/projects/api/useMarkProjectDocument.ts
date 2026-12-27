import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { storeProjectDocument } from './storeProjectDocuments';
import { type ProjectDocumentListItem, type ProjectDocumentState, toProjectDocumentItem } from './types';

export interface MarkProjectDocumentInput {
  documentId: string;
  state: ProjectDocumentState;
}

/** `PUT /api/projects/{projectId}/documents/{documentId}/state`. It does not touch the texts, so nobody's unsaved edits are refused because of it */
export function useMarkProjectDocument(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ documentId, state }: MarkProjectDocumentInput): Promise<ProjectDocumentListItem> => {
      const { data, response } = await api.PUT('/api/projects/{projectId}/documents/{documentId}/state', {
        params: { path: { projectId, documentId } },
        body: { state },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectDocumentItem(data);
    },
    onSuccess: (item) => storeProjectDocument(queryClient, projectId, item),
  });
}
