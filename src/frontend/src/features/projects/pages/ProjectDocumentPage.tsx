import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { useToast } from '@/components/ui/Toast';
import {
  isProjectDocumentChanged,
  isProjectDocumentsBusy,
  isProjectGone,
  projectDocumentQuery,
  projectBoundariesQuery,
  projectDocumentsQuery,
  projectKeys,
  useDeleteProjectDocument,
  useMarkProjectDocument,
  useUpdateProjectDocument,
  type ProjectDocument,
  type ProjectDocumentInput,
  type ProjectDocumentState,
} from '../api';
import { DeleteProjectDocumentDialog } from '../components/DeleteProjectDocumentDialog';
import { ProjectDocumentForm, type ProjectDocumentTexts } from '../components/ProjectDocumentForm';
import { ProjectDocumentView } from '../components/ProjectDocumentView';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useHoldSession } from '../hooks/useHoldSession';
import { useStoreNewDocument } from '../hooks/useStoreNewDocument';
import styles from './ProjectDocumentPage.module.scss';
import { ProjectDocumentNotFound } from './ProjectDocumentNotFound';

export interface ProjectDocumentPageProps {
  projectId: string;
  documentId: string;
}

const projectGoneMessage = 'This project no longer exists, or you are no longer a member.';

/** One document, for reading and editing (research R-11, R-12). Key it by document, so another one starts with reading */
export function ProjectDocumentPage({ projectId, documentId }: ProjectDocumentPageProps) {
  // The route loader has asked already; a document it did not find is not asked for again
  const { data: document, error, refetch } = useQuery({ ...projectDocumentQuery(projectId, documentId), retryOnMount: false });
  const { error: listError } = useQuery(projectDocumentsQuery(projectId));

  if (!document) {
    if (isProjectGone(error)) {
      return <ProjectDocumentNotFound projectId={projectId} />;
    }
    // The route shows what went wrong, with another try
    if (error) {
      throw error;
    }
    return <LoadingState label="Loading the document…" />;
  }

  return (
    <LoadedDocument
      projectId={projectId}
      document={document}
      // Both answer 404 when the whole project is gone
      isProjectDeleted={isProjectGone(listError)}
      isDeleted={isProjectGone(error) && !isProjectGone(listError)}
      onRefetch={async () => {
        const { data, error: refetchError } = await refetch();
        if (refetchError || !data) {
          throw refetchError ?? new Error('No answer.');
        }
        return data;
      }}
    />
  );
}

interface LoadedDocumentProps {
  projectId: string;
  /** As stored now, or as it was before someone deleted it */
  document: ProjectDocument;
  isProjectDeleted: boolean;
  isDeleted: boolean;
  /** Loads the document again. A 404 throws, and the page then shows that the document is gone */
  onRefetch: () => Promise<ProjectDocument>;
}

const toTexts = ({ name, shortDescription, origin, content, version }: ProjectDocument): ProjectDocumentTexts => ({
  name,
  shortDescription,
  origin,
  content,
  version,
});

/** Says why a change of the document failed */
function describeFailure(error: unknown, fallback: string): string {
  if (isProjectGone(error)) {
    return projectGoneMessage;
  }
  return isProjectDocumentsBusy(error) ? 'Others are changing the documents right now. Nothing was changed; try again.' : fallback;
}

function LoadedDocument({ projectId, document, isProjectDeleted, isDeleted, onRefetch }: LoadedDocumentProps) {
  const documentId = document.id;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: list } = useQuery(projectDocumentsQuery(projectId));
  const { mutateAsync: update } = useUpdateProjectDocument(projectId);
  const { mutateAsync: mark, isPending: isMarking } = useMarkProjectDocument(projectId);
  const { mutateAsync: remove, isPending: isRemoving } = useDeleteProjectDocument(projectId);
  const { store: storeAsNew, unansweredName } = useStoreNewDocument(projectId);

  const [isEditing, setIsEditing] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [announcement, setAnnouncement] = useState<string>();
  /** The version of the texts the person saw when choosing "Delete"; the dialog is open while it is set */
  const [versionToDelete, setVersionToDelete] = useState<string>();
  const [deleteError, setDeleteError] = useState<string>();
  // Read when the dialog opens, because the number may have changed since (010 research R-18)
  const boundaries = useQuery({ ...projectBoundariesQuery(projectId), enabled: versionToDelete !== undefined });
  const headingRef = useFocusHeading();
  const editRef = useRef<HTMLButtonElement>(null);
  useHoldSession(isEditing && isDirty);

  const otherNames = useMemo(
    () => list?.items.filter((item) => item.id !== documentId && item.name !== unansweredName).map((item) => item.name) ?? [],
    [list, documentId, unansweredName],
  );

  // A deleted document leaves the cache with its page. Earlier, the page would load it again and get a 404
  const wasRemoved = useRef(false);
  useEffect(
    () => () => {
      if (wasRemoved.current) {
        queryClient.removeQueries({ queryKey: projectKeys.document(projectId, documentId) });
      }
    },
    [queryClient, projectId, documentId],
  );

  const openOverview = () =>
    navigate({ to: '/projects/$projectId/documents', params: { projectId }, state: { focusHeading: true }, ignoreBlocker: true });

  /** Whether only the document is gone after a 404, and not the whole project. Throws when the project is, or when nobody knows */
  const isOnlyDocumentGone = async (): Promise<boolean> => {
    const { items } = await queryClient.fetchQuery({ ...projectDocumentsQuery(projectId), staleTime: 0 });
    return items.every((item) => item.id !== documentId);
  };

  /** After a 404 on a change: shows the page of a deleted document, or throws what is wrong instead */
  const showDeletion = async (error: unknown): Promise<void> => {
    if (!(await isOnlyDocumentGone())) {
      throw error;
    }
    await onRefetch().catch((refetchError: unknown) => {
      if (!isProjectGone(refetchError)) {
        throw refetchError;
      }
    });
  };

  const save = async (texts: ProjectDocumentInput, version: string | undefined): Promise<ProjectDocumentTexts | undefined> => {
    if (version === undefined) {
      return storeAsNew(texts);
    }
    try {
      const { name, shortDescription, origin, version: newVersion } = await update({ documentId, version, ...texts });
      toast.success({ title: 'Document saved' });
      return { name, shortDescription, origin, content: texts.content, version: newVersion };
    } catch (error) {
      if (!isProjectGone(error)) {
        throw error;
      }
      await showDeletion(error);
      return undefined;
    }
  };

  const loadLatest = async (): Promise<ProjectDocumentTexts | undefined> => {
    try {
      return toTexts(await onRefetch());
    } catch (error) {
      if (!isProjectGone(error)) {
        throw error;
      }
      await showDeletion(error);
      return undefined;
    }
  };

  const close = () => {
    if (isDeleted) {
      void openOverview();
      return;
    }
    flushSync(() => {
      setIsEditing(false);
      setIsDirty(false);
    });
    editRef.current?.focus();
  };

  const markAs = async (state: ProjectDocumentState) => {
    try {
      await mark({ documentId, state });
      setAnnouncement(state === 'outdated' ? 'Marked as outdated.' : 'Marked as current.');
    } catch (error) {
      if (!isProjectGone(error)) {
        throw error;
      }
      await showDeletion(error);
    }
  };

  const toggleState = () =>
    markAs(document.state === 'outdated' ? 'current' : 'outdated').catch((error: unknown) => {
      toast.error({ title: 'The document was not marked', description: describeFailure(error, 'Try again.') });
    });

  const removeDocument = async (version: string) => {
    try {
      await remove({ documentId, version });
    } catch (error) {
      // Deleted already is fine
      if (!isProjectGone(error) || !(await isOnlyDocumentGone())) {
        throw error;
      }
    }
    wasRemoved.current = true;
    toast.success({ title: 'Document deleted' });
    await openOverview();
  };

  /** Someone saved other texts since the person saw them. They see the latest ones before they decide again (FR-016) */
  const showLatestInsteadOfDeleting = async () => {
    try {
      await onRefetch();
      toast.error({
        title: 'The document was not deleted',
        description: 'Someone changed its texts meanwhile. The page now shows the latest ones.',
      });
    } catch (error) {
      if (!isProjectGone(error)) {
        setDeleteError('Someone changed the document meanwhile, and the latest texts could not be loaded. Nothing was deleted; try again.');
        return;
      }
    }
    setVersionToDelete(undefined);
  };

  const confirmDelete = async (version: string) => {
    setDeleteError(undefined);
    try {
      await removeDocument(version);
    } catch (error) {
      if (isProjectDocumentChanged(error)) {
        await showLatestInsteadOfDeleting();
      } else {
        setDeleteError(describeFailure(error, 'The document could not be deleted. Try again.'));
      }
    }
  };

  if (isEditing) {
    return (
      <section className={styles.Root} aria-labelledby="edit-document-heading">
        <h2 id="edit-document-heading" className={styles.Heading}>
          Edit document
        </h2>
        <ProjectDocumentForm
          document={toTexts(document)}
          otherNames={otherNames}
          onSave={save}
          onLoadLatest={loadLatest}
          onClose={close}
          deletedElsewhere={isDeleted}
          onDirtyChange={setIsDirty}
        />
      </section>
    );
  }

  if (isProjectDeleted) {
    return <InlineError message={projectGoneMessage} />;
  }

  return (
    <>
      <ProjectDocumentView
        name={document.name}
        shortDescription={document.shortDescription}
        origin={document.origin}
        content={document.content}
        outdated={document.state === 'outdated'}
        lastChange={{ at: document.lastChangedAt, by: document.lastChangedBy }}
        onEdit={() => setIsEditing(true)}
        onDelete={() => {
          setDeleteError(undefined);
          setVersionToDelete(document.version);
        }}
        onMark={() => void toggleState()}
        marking={isMarking}
        announcement={announcement}
        deletedElsewhere={isDeleted}
        overviewHref={`/projects/${projectId}/documents`}
        overviewLink={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} />}
        headingRef={headingRef}
        editRef={editRef}
      />
      <DeleteProjectDocumentDialog
        documentName={document.name}
        boundaryCount={boundaries.data?.filter(({ sourceDocumentId }) => sourceDocumentId === documentId).length}
        onRetryCount={boundaries.isError ? () => void boundaries.refetch() : undefined}
        retryingCount={boundaries.isFetching}
        open={versionToDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setVersionToDelete(undefined);
          }
        }}
        onConfirm={() => versionToDelete !== undefined && void confirmDelete(versionToDelete)}
        pending={isRemoving}
        error={deleteError}
      />
    </>
  );
}
