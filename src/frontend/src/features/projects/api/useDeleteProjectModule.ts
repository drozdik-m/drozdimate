import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import { createIdempotencyKey, repeatDelays, repeatUntilAnswered } from '@/lib/api/idempotency';
import { projectKeys } from './projectKeys';
import { sendDeleteModule, type AgreedCounts } from './variantRequests';

export interface DeleteProjectModuleInput {
  moduleId: string;
  /** How many entries the person agreed to take the module from; more than that are refused with 409 */
  counts: AgreedCounts;
}

/** More entries have the module than the person agreed to; nothing was deleted */
export const hasMoreEntries = (error: unknown): boolean => error instanceof ApiError && error.code === 'ModuleEntriesChanged';

/** `DELETE …/modules/{moduleId}`. The entries stay and the variants no longer contain it, so all their lists are loaded again */
export function useDeleteProjectModule(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ moduleId, counts }: DeleteProjectModuleInput) => {
      const key = createIdempotencyKey();
      return repeatUntilAnswered(() => sendDeleteModule(projectId, key, moduleId, counts), repeatDelays);
    },
    // After a refusal, the page waits for the lists, because the numbers on screen are old
    onSettled: (_data, error) => {
      const refetches = Promise.all(
        [projectKeys.modules, projectKeys.variants, projectKeys.workItems, projectKeys.risks, projectKeys.boundaries].map((keyOf) =>
          queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
        ),
      );
      return error ? refetches : undefined;
    },
  });
}
