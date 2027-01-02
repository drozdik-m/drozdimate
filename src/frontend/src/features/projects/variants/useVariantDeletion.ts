import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { OutcomeUnknownError } from '@/lib/api/idempotency';
import { isProjectGone } from '../api';
import { useDeleteProjectVariant } from '../api/useDeleteProjectVariant';
import { noAnswerMessage } from '../changes/changeQueue';
import type { DeleteVariantDialogProps } from '../components/DeleteVariantDialog';
import { settleChanges } from '../export/settleChanges';
import type { VariantItem } from './variantItem';
import { refusalMessage } from './variantMessages';
import { useVariants } from './variantsContext';

interface Deletion {
  key: string;
  name: string;
  open: boolean;
  pending?: boolean;
  error?: string;
}

/** Deletes a variant once the person confirmed it (FR-009). It is no change of the queue, because it has no undo (018 research R-10) */
export function useVariantDeletion(projectId: string, onDeleted: (key: string) => void) {
  const queryClient = useQueryClient();
  const { variantQueue } = useVariants();
  const deleteVariant = useDeleteProjectVariant(projectId);
  // Kept while the dialog fades out
  const [deletion, setDeletion] = useState<Deletion>();

  const confirm = async () => {
    const variantId = deletion && variantQueue.idOf(deletion.key);
    if (!deletion || variantId === undefined) {
      return;
    }
    const { key, name } = deletion;
    setDeletion({ key, name, open: true, pending: true });
    await settleChanges([variantQueue], queryClient);
    try {
      await deleteVariant.mutateAsync(variantId);
    } catch (error) {
      // Someone else may have deleted it already
      if (!isProjectGone(error)) {
        setDeletion({ key, name, open: true, error: error instanceof OutcomeUnknownError ? `${noAnswerMessage} Try again.` : refusalMessage(error) });
        return;
      }
    }
    // A name that could not be saved goes with its variant
    variantQueue.discard(key, 'name');
    setDeletion({ key, name, open: false });
    onDeleted(key);
  };

  return {
    ask: ({ id: key, name }: VariantItem) => setDeletion({ key, name, open: true }),
    /** For the dialog, once a variant was to be deleted */
    dialogProps: deletion && {
      variantName: deletion.name,
      open: deletion.open,
      pending: deletion.pending,
      error: deletion.error,
      onOpenChange: (open: boolean) => setDeletion({ key: deletion.key, name: deletion.name, open }),
      onConfirm: () => void confirm(),
    } satisfies DeleteVariantDialogProps,
  };
}
