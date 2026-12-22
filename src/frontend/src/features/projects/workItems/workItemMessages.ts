import { ApiError } from '@/lib/api/errors';
import { maxWorkItemLevels, maxWorkItems } from '../limits';

const messages: Readonly<Partial<Record<string, string>>> = {
  WorkItemLimitReached: `A project can have at most ${maxWorkItems.toLocaleString('en')} work items.`,
  WorkItemTooDeep: `Work items can have at most ${maxWorkItemLevels} levels.`,
  WorkBreakdownBusy: 'Others are changing the work items right now. Nothing was changed, please try again.',
  WorkItemChanged: 'Someone changed this item after you opened it, so your change was not saved.',
  WorkItemMoveTargetChanged: 'Someone changed the place the item was moved to.',
  WorkItemMoveIntoItself: 'An item cannot be moved into itself.',
};

export const noAnswerMessage = 'The server gave no clear answer.';

/** Why a change was refused, in words for the person */
export function refusalMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const known = error.code === undefined ? undefined : messages[error.code];
    return known ?? Object.values(error.errors)[0]?.[0] ?? 'The server refused the change.';
  }
  return 'Something went wrong.';
}
