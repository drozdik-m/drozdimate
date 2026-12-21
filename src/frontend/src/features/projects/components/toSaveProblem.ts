import { ApiError } from '@/lib/api/errors';
import { toFieldErrors } from '@/lib/forms';
import { isProjectChanged, isProjectGone } from '../api';

/** Why a project save failed, as the forms show it */
export type SaveProblem = { kind: 'changed' } | { kind: 'gone' } | { kind: 'failed'; message: string };

/**
 * Sorts a failed save: someone saved first, the project is gone, or something else.
 * `fieldNames` are the form's fields; a message about one of them shows on the field, not here.
 */
export function toSaveProblem(error: unknown, fieldNames: readonly string[], fallback: string): SaveProblem {
  if (isProjectChanged(error)) {
    return { kind: 'changed' };
  }
  if (isProjectGone(error)) {
    return { kind: 'gone' };
  }
  if (error instanceof ApiError) {
    return { kind: 'failed', message: toFieldErrors(error, fieldNames).form ?? fallback };
  }
  return { kind: 'failed', message: 'The server could not be reached. Your changes are still here; try again.' };
}
