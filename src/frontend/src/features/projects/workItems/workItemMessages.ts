import { ApiError } from '@/lib/api/errors';
import { maxWorkItemLevels, maxWorkItems } from '../limits';

/** Why the estimate of an item that got children is not saved */
export const isBranchMessage = 'This item has children now, so it is not estimated itself.';

const messages: Readonly<Partial<Record<string, string>>> = {
  WorkItemLimitReached: `A project can have at most ${maxWorkItems.toLocaleString('en')} work items.`,
  WorkItemTooDeep: `Work items can have at most ${maxWorkItemLevels} levels.`,
  WorkBreakdownBusy: 'Others are changing the work items right now. Nothing was changed, please try again.',
  WorkItemChanged: 'Someone changed this item after you opened it, so your change was not saved.',
  WorkItemEstimateChanged: 'Someone changed this estimate after you opened it, so your numbers were not saved.',
  WorkItemIsBranch: isBranchMessage,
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
