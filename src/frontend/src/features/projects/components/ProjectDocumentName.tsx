import { useQuery } from '@tanstack/react-query';
import { projectDocumentQuery } from '../api';

export interface ProjectDocumentNameProps {
  /** The parameters of the document's route */
  params: Readonly<Record<string, string>>;
  /** Shown for a document that does not exist or could not be loaded */
  fallbackText?: string;
}

/** A document's current name. It only follows what its page loads, so it asks the server nothing itself */
export function ProjectDocumentName({ params, fallbackText }: ProjectDocumentNameProps) {
  const { data: document } = useQuery({ ...projectDocumentQuery(params.projectId, params.documentId), enabled: false });
  return document?.name ?? fallbackText;
}
