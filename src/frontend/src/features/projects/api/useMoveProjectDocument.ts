import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { projectKeys } from './projectKeys';
import { loadProjectDocuments } from './projectQueries';
import { storeProjectDocuments } from './storeProjectDocuments';
import { type ProjectDocuments, toProjectDocuments } from './types';

export interface MoveProjectDocumentInput {
  documentId: string;
  /** The document's new place, counted from 0 */
  toIndex: number;
  /** The list version the move was made in, `undefined` when the list does not know it */
  version: string | undefined;
}

/**
 * `PUT /api/projects/{projectId}/documents/{documentId}/position`. The new order shows at once, also in the menu.
 * A failure restores the previous one, and the list is loaded again when someone else changed it.
 */
export function useMoveProjectDocument(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = projectKeys.documentList(projectId);

  return useMutation({
    mutationFn: async ({ documentId, toIndex, version: knownVersion }: MoveProjectDocumentInput): Promise<ProjectDocuments> => {
      // `onMutate` has moved it in the cache already
      const moved = queryClient.getQueryData<ProjectDocuments>(queryKey);
      const version = knownVersion ?? (await readVersion(projectId, documentId, toIndex, moved));
      const { data, response } = await api.PUT('/api/projects/{projectId}/documents/{documentId}/position', {
        params: { path: { projectId, documentId } },
        body: { position: toIndex + 1, version },
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectDocuments(data);
    },
    onMutate: async ({ documentId, toIndex }) => {
      // A refetch landing now would put the old order back
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ProjectDocuments>(queryKey);
      if (previous) {
        queryClient.setQueryData<ProjectDocuments>(queryKey, reorder(previous, documentId, toIndex));
      }
      return { previous };
    },
    onError: async (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
    onSuccess: (documents) => storeProjectDocuments(queryClient, projectId, documents),
  });
}

/**
 * The version of the stored list, when moving the document in it gives the order on screen.
 * Otherwise someone else changed the list, so it is refused as the server refuses an old version.
 */
async function readVersion(projectId: string, documentId: string, toIndex: number, moved: ProjectDocuments | undefined) {
  const stored = await loadProjectDocuments(projectId);
  const order = (documents: ProjectDocuments | undefined) => documents?.items.map(({ id }) => id).join();
  if (stored.version === undefined || order(reorder(stored, documentId, toIndex)) !== order(moved)) {
    throw new ApiError(409);
  }
  return stored.version;
}

/** The list with one document moved and the positions renumbered; the list version stays until the server answers */
function reorder(documents: ProjectDocuments, documentId: string, toIndex: number): ProjectDocuments {
  const items = [...documents.items];
  const fromIndex = items.findIndex((item) => item.id === documentId);
  if (fromIndex < 0) {
    return documents;
  }
  const [moved] = items.splice(fromIndex, 1);
  items.splice(toIndex, 0, moved);
  return { ...documents, items: items.map((item, index) => ({ ...item, position: index + 1 })) };
}
