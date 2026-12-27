import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { createIdempotencyKey, OutcomeUnknownError } from '@/lib/api/idempotency';
import { useAddProjectDocument, type ProjectDocumentInput } from '../api';

/**
 * Adds the texts of a form as a new document and opens it.
 * Another try with the same texts is the same action, also after a lost answer: it creates no second document (research R-05).
 */
export function useStoreNewDocument(projectId: string) {
  const navigate = useNavigate();
  const toast = useToast();
  const { mutateAsync: add } = useAddProjectDocument(projectId);
  const attempt = useRef<{ key: string; texts: string }>(undefined);
  const [unansweredName, setUnansweredName] = useState<string>();

  /** Resolves once the new document is open; there is nothing left for the form to show. A failure throws and the form stays */
  const store = async ({ name, shortDescription, origin, content }: ProjectDocumentInput): Promise<undefined> => {
    const texts = JSON.stringify([name, shortDescription, origin, content]);
    if (attempt.current?.texts !== texts) {
      attempt.current = { key: createIdempotencyKey(), texts };
    }

    setUnansweredName(name);
    try {
      const { id } = await add({ key: attempt.current.key, name, shortDescription, origin, content });
      toast.success({ title: 'Document added' });
      await navigate({
        to: '/projects/$projectId/documents/$documentId',
        params: { projectId, documentId: id },
        state: { focusHeading: true },
        // Back leads to where the person came from, not to an empty form
        replace: true,
        // The form still counts as changed
        ignoreBlocker: true,
      });
    } catch (error) {
      if (!(error instanceof OutcomeUnknownError)) {
        setUnansweredName(undefined);
      }
      throw error;
    }
  };

  return {
    store,
    /** The name of an add without an answer. The list may already hold it as this very document, so the form must not call it taken */
    unansweredName,
  };
}
