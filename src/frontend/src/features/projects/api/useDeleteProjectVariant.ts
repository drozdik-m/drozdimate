import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey, repeatDelays, repeatUntilAnswered } from '@/lib/api/idempotency';
import { projectKeys } from './projectKeys';
import { sendDeleteVariant } from './variantRequests';

/** `DELETE …/variants/{variantId}`. Resolves once the new list is there, so the card has left */
export function useDeleteProjectVariant(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variantId: string) => {
      const key = createIdempotencyKey();
      return repeatUntilAnswered(() => sendDeleteVariant(projectId, key, variantId), repeatDelays);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: projectKeys.variants(projectId) }),
  });
}
