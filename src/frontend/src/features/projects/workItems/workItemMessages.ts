import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectBusyMessage } from '../api';
import { maxWorkItemLevels, maxWorkItems } from '../limits';
import { assignRefusals } from '../variants/assignMessages';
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
  ...assignRefusals,
  WorkItemFollowsModule: 'Its module now comes from another item.',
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

const counted = (count: number, one: string, many: string) => (count === 1 ? `1 item ${one}` : `${formatNumber(count)} items ${many}`);

/** What an assignment did to the items below that had modules of their own */
export const nowFollowMessage = (count: number, moduleName: string) => `${counted(count, 'below now follows', 'below now follow')} “${moduleName}”.`;

/** How many own modules a move removed */
export const lostModulesMessage = (count: number) => counted(count, 'lost its own module.', 'lost their own module.');

/** Where a moved item counts now. `moduleName` is `null` for no module */
export const movedModuleMessage = (name: string, moduleName: string | null) =>
  moduleName === null ? `“${name}” now counts in every variant.` : `“${name}” now belongs to “${moduleName}”.`;

/** How many own modules an undo could not bring back */
export const skippedModulesMessage = (count: number) =>
  count === 1 ? '1 item was changed meanwhile and stays as it is.' : `${formatNumber(count)} items were changed meanwhile and stay as they are.`;
