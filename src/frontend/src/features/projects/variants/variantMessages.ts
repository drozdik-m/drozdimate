import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectBusyMessage } from '../api';
import { maxModules, maxVariants } from '../limits';

export const variantLimitMessage = `A project can have at most ${formatNumber(maxVariants)} variants.`;

const messages: Readonly<Partial<Record<string, string>>> = {
  ModuleNameTaken: 'Another module has this name.',
  ModuleLimitReached: `A project can have at most ${formatNumber(maxModules)} modules.`,
  ModuleNotFound: 'This module no longer exists.',
  ModuleChanged: 'Someone changed this module after you opened it, so your change was not saved.',
  ModuleMoveTargetChanged: 'Someone changed the place it was moved to.',
  VariantNameTaken: 'Another variant has this name.',
  VariantLimitReached: variantLimitMessage,
  VariantChanged: 'Someone changed this variant after you opened it, so your change was not saved.',
  VariantMoveTargetChanged: 'Someone changed the place it was moved to.',
  ModuleEntriesChanged: 'Meanwhile, more entries have this module.',
  ProjectBusy: projectBusyMessage,
};

/** Why a change was refused, in words for the person */
export function refusalMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const known = error.code === undefined ? undefined : messages[error.code];
    return known ?? Object.values(error.errors)[0]?.[0] ?? 'The server refused the change.';
  }
  return 'Something went wrong.';
}
