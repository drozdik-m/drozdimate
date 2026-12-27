import type { Boundary, ProjectDocumentListItem } from '../api';

/** The document a boundary comes from, as its row shows it */
export interface BoundarySource {
  documentId: string;
  /** `undefined` while the list of documents is missing, or when the document is not in it */
  name?: string;
  outdated: boolean;
}

export type FindSource = (documentId: string | null) => BoundarySource | undefined;

/**
 * Finds sources in the list of documents, `undefined` while it is not loaded (research R-15).
 * Every row with the same document gets the same object, so rows that did not change need not render again.
 */
export function sourcesIn(documents: readonly ProjectDocumentListItem[] | undefined): FindSource {
  const sources = new Map<string, BoundarySource>(
    documents?.map(({ id, name, state }) => [id, { documentId: id, name, outdated: state === 'outdated' }]),
  );

  return (documentId) => {
    if (documentId === null) {
      return undefined;
    }
    const known = sources.get(documentId);
    if (known) {
      return known;
    }
    const unknown = { documentId, outdated: false };
    sources.set(documentId, unknown);
    return unknown;
  };
}

/** Whether a boundary has a source that is not in the loaded list, because the two lists come from different moments */
export function hasUnknownSource(boundaries: readonly Boundary[], documents: readonly ProjectDocumentListItem[]): boolean {
  const ids = new Set(documents.map(({ id }) => id));
  return boundaries.some(({ sourceDocumentId }) => sourceDocumentId !== null && !ids.has(sourceDocumentId));
}
