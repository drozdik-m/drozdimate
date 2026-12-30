import { useSuspenseQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectDocumentsQuery } from '../api';
import { ProjectDocumentForm } from '../components/ProjectDocumentForm';
import { useHoldSession } from '../hooks/useHoldSession';
import { useStoreNewDocument } from '../hooks/useStoreNewDocument';
import { maxDocuments } from '../limits';
import styles from './ProjectDocumentPage.module.scss';

export interface NewProjectDocumentPageProps {
  projectId: string;
}

/** Adds a document and opens it for reading (User Story 1, scenarios 2 and 3) */
export function NewProjectDocumentPage({ projectId }: NewProjectDocumentPageProps) {
  // The route loader fetched it, so this never suspends on the first render
  const {
    data: { items },
  } = useSuspenseQuery(projectDocumentsQuery(projectId));
  const navigate = useNavigate();
  const { store, unansweredName } = useStoreNewDocument(projectId);
  const [isDirty, setIsDirty] = useState(false);
  useHoldSession(isDirty);

  const otherNames = useMemo(() => items.map((item) => item.name).filter((name) => name !== unansweredName), [items, unansweredName]);

  // Once the form was shown it stays, also when someone else takes the last free place: the typed text must not disappear
  const hasRoom = items.length < maxDocuments;
  const [isStarted, setIsStarted] = useState(hasRoom);
  if (hasRoom && !isStarted) {
    setIsStarted(true);
  }

  if (!isStarted) {
    return (
      <EmptyState
        title="No room for another document"
        action={
          <ButtonLink
            href={`/projects/${projectId}/documents`}
            render={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} />}
          >
            Go to the documents
          </ButtonLink>
        }
      >
        <p>A project can have at most {formatNumber(maxDocuments)} documents.</p>
      </EmptyState>
    );
  }

  return (
    <section className={styles.Root} aria-labelledby="new-document-heading">
      <h2 id="new-document-heading" className={styles.Heading}>
        New document
      </h2>
      <ProjectDocumentForm
        otherNames={otherNames}
        onSave={store}
        onLoadLatest={() => Promise.reject(new ApiError(404))}
        onClose={() =>
          // The form has asked already
          void navigate({ to: '/projects/$projectId/documents', params: { projectId }, state: { focusHeading: true }, ignoreBlocker: true })
        }
        onDirtyChange={setIsDirty}
      />
    </section>
  );
}
