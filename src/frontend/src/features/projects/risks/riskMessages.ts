import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectBusyMessage } from '../api';
import { maxRisks } from '../limits';
import { assignRefusals, joinNotes, lostModuleNote } from '../variants/assignMessages';

const messages: Readonly<Partial<Record<string, string>>> = {
  RiskLimitReached: `A project can have at most ${formatNumber(maxRisks)} risks.`,
  ProjectBusy: projectBusyMessage,
  RiskChanged: 'Someone changed this risk after you opened it, so your change was not saved.',
  RiskMoveTargetChanged: 'Someone changed the place it was moved to.',
  RiskWorkItemNotFound: 'The work item no longer exists.',
  RiskBoundaryNotFound: 'The boundary no longer exists.',
  ...assignRefusals,
  RiskFollowsWorkItem: 'Its module now comes from its work item.',
};

/** Why a change was refused, in words for the person */
export function refusalMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const known = error.code === undefined ? undefined : messages[error.code];
    return known ?? Object.values(error.errors)[0]?.[0] ?? 'The server refused the change.';
  }
  return 'Something went wrong.';
}

/** What a risk lost by an undo, `undefined` when it has all its links and its module */
export function lostLinksMessage(workItemRemoved: boolean, boundaryRemoved: boolean, moduleRemoved: boolean): string | undefined {
  const links =
    workItemRemoved && boundaryRemoved
      ? 'Its work item and boundary no longer exist.'
      : workItemRemoved
        ? 'Its work item no longer exists.'
        : boundaryRemoved
          ? 'Its boundary no longer exists.'
          : undefined;
  return joinNotes(links, moduleRemoved && lostModuleNote);
}
