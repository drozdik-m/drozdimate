import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { OutcomeUnknownError } from '@/lib/api/idempotency';
import { isProjectGone } from '../api';
import { hasMoreEntries, useDeleteProjectModule } from '../api/useDeleteProjectModule';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { noAnswerMessage } from '../changes/changeQueue';
import type { DeleteModuleDialogProps } from '../components/DeleteModuleDialog';
import { settleChanges } from '../export/settleChanges';
import { useRiskQueue } from '../risks/risksContext';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import type { ModuleItem } from './moduleItem';
import type { ModuleEntries } from './moduleTexts';
import { refusalMessage } from './variantMessages';
import { useVariants } from './variantsContext';

interface Deletion {
  key: string;
  name: string;
  open: boolean;
  pending?: boolean;
  hasGrown?: boolean;
  error?: string;
}

export interface ModuleDeletionOptions {
  /** What has the module now, by the key of its row; `undefined` while not known */
  entriesOf: (key: string) => ModuleEntries | undefined;
  /** The module is deleted and its row will leave */
  onDeleted: (key: string) => void;
}

/** Deletes a module once the person confirmed it with the numbers on screen (FR-007). It is no change of the queue, because it has no undo (018 research R-10) */
export function useModuleDeletion(projectId: string, { entriesOf, onDeleted }: ModuleDeletionOptions) {
  const queryClient = useQueryClient();
  const { moduleQueue, variantQueue } = useVariants();
  const queues = [moduleQueue, variantQueue, useWorkItemQueue(), useRiskQueue(), useBoundaryQueue()];
  const deleteModule = useDeleteProjectModule(projectId);
  // Kept while the dialog fades out
  const [deletion, setDeletion] = useState<Deletion>();
  const entries = deletion && entriesOf(deletion.key);

  const confirm = async () => {
    const moduleId = deletion && moduleQueue.idOf(deletion.key);
    if (!deletion || !entries || moduleId === undefined) {
      return;
    }
    const { key, name } = deletion;
    setDeletion({ key, name, open: true, pending: true });
    // One of them may still give the module to an entry
    await settleChanges(queues, queryClient);
    try {
      const { workItemCount: workItems, riskCount: risks, boundaryCount: boundaries } = entries;
      await deleteModule.mutateAsync({ moduleId, counts: { workItems, risks, boundaries } });
    } catch (error) {
      // Someone else may have deleted it already
      if (!isProjectGone(error)) {
        setDeletion({
          key,
          name,
          open: true,
          ...(hasMoreEntries(error) ? { hasGrown: true } : { error: error instanceof OutcomeUnknownError ? `${noAnswerMessage} Try again.` : refusalMessage(error) }),
        });
        return;
      }
    }
    // A text that could not be saved goes with its module
    moduleQueue.discard(key, 'text');
    moduleQueue.discard(key, 'description');
    setDeletion({ key, name, open: false });
    onDeleted(key);
  };

  return {
    ask: ({ id: key, text: name }: ModuleItem) => setDeletion({ key, name, open: true }),
    /** For the dialog, once a module was to be deleted */
    dialogProps: deletion && {
      moduleName: deletion.name,
      entries,
      open: deletion.open,
      pending: deletion.pending,
      hasGrown: deletion.hasGrown,
      error: deletion.error,
      onOpenChange: (open: boolean) => setDeletion({ key: deletion.key, name: deletion.name, open }),
      onConfirm: () => void confirm(),
    } satisfies DeleteModuleDialogProps,
  };
}
