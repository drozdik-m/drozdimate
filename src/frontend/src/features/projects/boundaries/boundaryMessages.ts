import { ApiError } from '@/lib/api/errors';
import { maxBoundaries } from '../limits';
import { shortText } from './shortText';

/** What a person can type for a boundary, each stored and refused on its own */
export type BoundaryField = 'text' | 'description';

/** Names a part of a boundary for screen readers, such as "the description of Data stays in the EU" */
export const fieldWords = (field: BoundaryField, text: string) => `the ${field} of ${shortText(text)}`;

/** Names a boundary in a message */
export const quote = (text: string) => `"${shortText(text)}"`;

export const limitMessage = `A project can have at most ${maxBoundaries} boundaries.`;

/** Stands below the last row of a pasted list, whose outcome is unknown for all of its rows */
export const uncertainRows = (count: number) => `These ${count} boundaries may not be saved.`;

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
