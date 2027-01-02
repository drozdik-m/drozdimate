import type { QueryClient } from '@tanstack/react-query';
import { projectKeys } from './projectKeys';
import type { ProjectDocument, ProjectDocumentListItem, ProjectDocuments } from './types';

/**
 * Puts the list a change answered with into the cache.
 * A read still running may hold the list from before the change, so it is cancelled first; otherwise it would arrive later and undo the change on screen.
 */
export async function storeProjectDocuments(queryClient: QueryClient, projectId: string, documents: ProjectDocuments): Promise<void> {
  const queryKey = projectKeys.documentList(projectId);
  await queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData(queryKey, documents);
}

/**
 * Puts the one document a change answered with into the list and, with its content, into the cache of the document.
 * `content` is the text the change sent; leave it out when the change did not touch the texts.
 */
export async function storeProjectDocument(
  queryClient: QueryClient,
  projectId: string,
  item: ProjectDocumentListItem,
  content?: string,
): Promise<void> {
  const listKey = projectKeys.documentList(projectId);
  const documentKey = projectKeys.document(projectId, item.id);
  await Promise.all([queryClient.cancelQueries({ queryKey: listKey }), queryClient.cancelQueries({ queryKey: documentKey })]);

  const list = queryClient.getQueryData<ProjectDocuments>(listKey);
  if (list?.items.some((other) => other.id === item.id)) {
    queryClient.setQueryData<ProjectDocuments>(listKey, {
      ...list,
      items: list.items.map((other) => (other.id === item.id ? item : other)),
    });
  } else {
    // A new document is the last one. It also changes the version of the list, which only the list itself tells
    if (list) {
      queryClient.setQueryData<ProjectDocuments>(listKey, { version: undefined, items: [...list.items, item] });
    }
    void queryClient.invalidateQueries({ queryKey: listKey });
  }

  const stored = queryClient.getQueryData<ProjectDocument>(documentKey);
  if (content !== undefined) {
    queryClient.setQueryData<ProjectDocument>(documentKey, { ...item, content });
  } else if (stored?.version === item.version) {
    queryClient.setQueryData<ProjectDocument>(documentKey, { ...item, content: stored.content });
  } else {
    // Someone saved other texts meanwhile. The new version must not stand beside the old content, or a save would overwrite theirs
    void queryClient.invalidateQueries({ queryKey: documentKey });
  }
}
