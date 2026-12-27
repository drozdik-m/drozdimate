import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { repeatUntilAnswered } from '@/lib/api/idempotency';
import { projectKeys } from './projectKeys';
import { storeProjectDocument } from './storeProjectDocuments';
import { type ProjectDocumentListItem, toProjectDocumentItem } from './types';

/** The texts of a document as a person enters them */
export interface ProjectDocumentInput {
  name: string;
  shortDescription: string;
  origin: string;
  content: string;
}

export interface AddProjectDocumentInput extends ProjectDocumentInput {
  /** The idempotency key of the action. Another try with the same texts sends the same key, so the document is added once */
  key: string;
}

/**
 * `POST /api/projects/{projectId}/documents`: one document at the end. Repeats the request while no answer comes,
 * then throws `OutcomeUnknownError`. After a failure the list is loaded again, because it may hold what the failure is about.
 */
export function useAddProjectDocument(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ key, name, shortDescription, origin, content }: AddProjectDocumentInput): Promise<ProjectDocumentListItem> =>
      repeatUntilAnswered(async () => {
        const { data, response } = await api.POST('/api/projects/{projectId}/documents', {
          params: { path: { projectId }, header: { 'Idempotency-Key': key } },
          body: { name, shortDescription, origin, content },
        });
        if (!data) {
          throw new ApiError(response.status);
        }
        return toProjectDocumentItem(data);
      }),
    onSuccess: (item, { content }) => storeProjectDocument(queryClient, projectId, item, content),
    onError: () => void queryClient.invalidateQueries({ queryKey: projectKeys.documentList(projectId) }),
  });
}
