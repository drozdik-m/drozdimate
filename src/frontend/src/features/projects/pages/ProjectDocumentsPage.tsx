import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Link } from '@/components/ui/Link';
import { SortableList, type SortableMove } from '@/components/ui/SortableList';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { fetchProjectContext, projectBoundariesQuery, projectDocumentsQuery, useMoveProjectDocument } from '../api';
import { CopyContextButton } from '../components/CopyContextButton';
import { ProjectDocumentRow } from '../components/ProjectDocumentRow';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useRestoreHandleFocus } from '../hooks/useRestoreHandleFocus';
import { maxDocuments } from '../limits';
import { projectSections } from '../sections';
import styles from './ProjectDocumentsPage.module.scss';

export interface ProjectDocumentsPageProps {
  projectId: string;
}

/** The overview of a project's documents: what they are for while there are none, else the list in its order (FR-007 to FR-009) */
export function ProjectDocumentsPage({ projectId }: ProjectDocumentsPageProps) {
  // The route loader fetched it, so this never suspends on the first render
  const { data: documents } = useSuspenseQuery(projectDocumentsQuery(projectId));
  const toast = useToast();
  const moveDocument = useMoveProjectDocument(projectId);
  const headingRef = useFocusHeading();
  const listRef = useRef<HTMLDivElement>(null);
  const { items } = documents;
  const hasCurrentDocument = items.some((item) => item.state === 'current');
  // Only asked for when the documents alone do not tell whether there is something to copy (010 research R-17)
  const { data: boundaries } = useQuery({ ...projectBoundariesQuery(projectId), enabled: !hasCurrentDocument });
  const restoreFocusTo = useRestoreHandleFocus(listRef, items.map((item) => item.id).join('\n'));

  const move = async ({ id, toIndex }: SortableMove) => {
    restoreFocusTo(id);
    try {
      await moveDocument.mutateAsync({ documentId: id, toIndex, version: documents.version });
    } catch (error) {
      const isChanged = error instanceof ApiError && (error.status === 409 || error.status === 404);
      toast.error({
        title: 'The document was not moved',
        description: isChanged
          ? 'Someone else changed the documents meanwhile. The list now shows their changes.'
          : 'The order was put back. Try again.',
      });
    }
  };

  const addLink = (
    <ButtonLink
      iconStart={<Plus />}
      href={`/projects/${projectId}/documents/new`}
      render={<RouterLink to="/projects/$projectId/documents/new" params={{ projectId }} />}
    >
      Add document
    </ButtonLink>
  );

  const copyButton = (
    // Available also while the boundaries are not known: then the server decides
    <CopyContextButton onLoad={() => fetchProjectContext(projectId)} nothingToCopy={!hasCurrentDocument && boundaries?.length === 0} />
  );

  return (
    <section className={styles.Root} aria-labelledby="documents-heading">
      {/* Focusable, so focus has a place to go after a delete */}
      <h2 ref={headingRef} id="documents-heading" tabIndex={-1} className={styles.Heading}>
        {projectSections.documents.text}
      </h2>

      {items.length === 0 ? (
        <>
          <EmptyState title="No documents yet" level={3} action={addLink}>
            <p>
              Documents hold the background of the project for people and AI. Typical ones are a brief, requirements, a glossary and open
              questions. What the project must respect, assumes or will not do belongs to{' '}
              <Link href={`/projects/${projectId}/boundaries`} render={<RouterLink to="/projects/$projectId/boundaries" params={{ projectId }} />}>
                Boundaries
              </Link>
              .
            </p>
          </EmptyState>
          {boundaries !== undefined && boundaries.length > 0 && copyButton}
        </>
      ) : (
        <>
          <div className={styles.Actions}>
            {items.length < maxDocuments ? (
              addLink
            ) : (
              <div className={styles.Add}>
                <Button iconStart={<Plus />} disabled focusableWhenDisabled aria-describedby="documents-limit">
                  Add document
                </Button>
                <p id="documents-limit" className={styles.Limit}>
                  A project can have at most {formatNumber(maxDocuments)} documents.
                </p>
              </div>
            )}
            {copyButton}
          </div>
          <div ref={listRef}>
            {/* No drags while a move is stored, so every move starts from the list the server has */}
            <SortableList.Root
              items={items}
              label="Documents"
              getItemLabel={(item) => item.name}
              onMove={(change) => void move(change)}
              disabled={moveDocument.isPending}
            >
              {(item, index) => (
                <SortableList.Item key={item.id} id={item.id} index={index}>
                  <ProjectDocumentRow
                    name={item.name}
                    shortDescription={item.shortDescription}
                    outdated={item.state === 'outdated'}
                    lastChange={{ at: item.lastChangedAt, by: item.lastChangedBy }}
                    href={`/projects/${projectId}/documents/${item.id}`}
                    link={<RouterLink to="/projects/$projectId/documents/$documentId" params={{ projectId, documentId: item.id }} />}
                    handle={<SortableList.Handle />}
                  />
                </SortableList.Item>
              )}
            </SortableList.Root>
          </div>
        </>
      )}
    </section>
  );
}
