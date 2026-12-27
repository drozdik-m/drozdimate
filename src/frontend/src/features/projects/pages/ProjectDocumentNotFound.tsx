import { Link as RouterLink } from '@tanstack/react-router';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export interface ProjectDocumentNotFoundProps {
  projectId: string;
}

/** The address of a document that does not exist, inside the project that stays usable */
export function ProjectDocumentNotFound({ projectId }: ProjectDocumentNotFoundProps) {
  return (
    <EmptyState
      title="This document does not exist"
      action={
        <ButtonLink href={`/projects/${projectId}/documents`} render={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} />}>
          Go to the documents
        </ButtonLink>
      }
    >
      <p>Someone may have deleted it, or the address is wrong.</p>
    </EmptyState>
  );
}
