import { ApiError } from '@/lib/api/errors';
import { maxBoundaries } from '../limits';

const limitMessage = `A project can have at most ${maxBoundaries} boundaries.`;

const messages: Readonly<Partial<Record<string, string>>> = {
  BoundaryLimitReached: limitMessage,
  BoundaryListBusy: 'Others are changing the boundaries right now. Nothing was changed, please try again.',
  BoundaryChanged: 'Someone changed this boundary after you opened it, so your change was not saved.',
  BoundaryMoveTargetChanged: 'Someone changed the place it was moved to.',
  BoundarySourceNotFound: 'The document no longer exists.',
};

/** Why a change was refused, in words for the person */
export function refusalMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const known = error.code === undefined ? undefined : messages[error.code];
    return known ?? Object.values(error.errors)[0]?.[0] ?? 'The server refused the change.';
  }
  return 'Something went wrong.';
}
