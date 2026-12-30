import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectBusyMessage } from '../api';
import { maxWorkItemLevels, maxWorkItems } from '../limits';
import type { WorkItemField } from './pendingWorkItems';

/** Why the estimate of an item that got children is not saved */
export const isBranchMessage = 'This item has children now, so it is not estimated itself.';

const messages: Readonly<Partial<Record<string, string>>> = {
  WorkItemLimitReached: `A project can have at most ${formatNumber(maxWorkItems)} work items.`,
  WorkItemTooDeep: `Work items can have at most ${formatNumber(maxWorkItemLevels)} levels.`,
  ProjectBusy: projectBusyMessage,
  WorkItemChanged: 'Someone changed this item after you opened it, so your change was not saved.',
  WorkItemEstimateChanged: 'Someone changed this estimate after you opened it, so your numbers were not saved.',
  WorkItemIsBranch: isBranchMessage,
  WorkItemMoveTargetChanged: 'Someone changed the place the item was moved to.',
  WorkItemMoveIntoItself: 'An item cannot be moved into itself.',
};

/** Why a change was refused, in words for the person */
export function refusalMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const known = error.code === undefined ? undefined : messages[error.code];
    return known ?? Object.values(error.errors)[0]?.[0] ?? 'The server refused the change.';
  }
  return 'Something went wrong.';
}

const fieldNames: Readonly<Record<WorkItemField, string>> = { name: 'the name', description: 'the description of', estimate: 'the estimate of' };

/** Names a part of an item for screen readers, such as "the estimate of Login" */
export const fieldWords = (field: WorkItemField, name: string) => `${fieldNames[field]} ${name}`;
