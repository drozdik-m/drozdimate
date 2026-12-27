import { ApiError } from '@/lib/api/errors';
import { toFieldErrors } from '@/lib/forms';
import { isProjectChanged, isProjectDocumentChanged, isProjectDocumentLimitReached, isProjectDocumentsBusy, isProjectGone } from '../api';
import { maxDocuments } from '../limits';

/** Why a project save failed, as the forms show it. `gone` is the whole project, `documentGone` only the document in the form */
export type SaveProblem = { kind: 'changed' } | { kind: 'gone' } | { kind: 'documentGone' } | { kind: 'failed'; message: string };

/**
 * Sorts a failed save: someone saved first, the project is gone, or something else.
 * `fieldNames` are the form's fields; a message about one of them shows on the field, not here.
 */
export function toSaveProblem(error: unknown, fieldNames: readonly string[], fallback: string): SaveProblem {
  if (isProjectChanged(error) || isProjectDocumentChanged(error)) {
    return { kind: 'changed' };
  }
  if (isProjectGone(error)) {
    return { kind: 'gone' };
  }
  if (isProjectDocumentsBusy(error)) {
    return { kind: 'failed', message: 'Others are changing the documents right now. Nothing was changed; try again.' };
  }
  if (isProjectDocumentLimitReached(error)) {
    return { kind: 'failed', message: `A project can have at most ${maxDocuments} documents.` };
  }
  if (error instanceof ApiError) {
    return { kind: 'failed', message: toFieldErrors(error, fieldNames, { fallback }).form ?? fallback };
  }
  return { kind: 'failed', message: 'The server could not be reached. Your changes are still here; try again.' };
}
