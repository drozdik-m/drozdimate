import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { projectExportQuery, projectKeys } from '../api';
import { isVariantGone } from '../api/errors';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { NotStoredError } from '../changes/changeQueue';
import { useRiskQueue } from '../risks/risksContext';
import type { EffortUnit } from '../summary/effortUnit';
import { wordFor } from '../summary/words';
import type { ChosenVariant } from '../variants/useChosenVariant';
import { useVariants } from '../variants/variantsContext';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { copyMarkdown, type CopyMarkdownResult, type MarkdownCopy } from './copyMarkdown';
import { buildExport } from './exportContent';
import { useExport } from './exportContext';
import { partsToText, type ExportPartId } from './exportParts';
import { exportTexts } from './exportTexts';
import { settleChanges } from './settleChanges';
import { toMarkdown } from './toMarkdown';

export interface ExportActionsOptions {
  projectId: string;
  unit: EffortUnit;
  /** Nothing can be exported while it is not known */
  variant: ChosenVariant['variant'];
  ticks: ReadonlySet<ExportPartId>;
}

/** The two ways to take an export out. While one runs, neither can start again (017 FR-017) */
export function useExportActions({ projectId, unit, variant, ticks }: ExportActionsOptions) {
  const queryClient = useQueryClient();
  const { moduleQueue, variantQueue } = useVariants();
  const queues = [useWorkItemQueue(), useRiskQueue(), useBoundaryQueue(), moduleQueue, variantQueue];
  const { note, setPrintRequest } = useExport();
  const navigate = useNavigate();
  const toast = useToast();
  const [running, setRunning] = useState<'markdown' | 'pdf'>();
  // Set at once, so a second press cannot start before the button shows progress
  const isRunning = useRef(false);
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  const [refusedCopy, setRefusedCopy] = useState<MarkdownCopy>();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isProjectGone, setIsProjectGone] = useState(false);

  /** Waits for the changes on their way. A new variant has its id only then, or `undefined` when it could not be stored */
  const settle = async () => {
    const isEverythingStored = await settleChanges(queues, queryClient);
    return { isEverythingStored, variantId: variant ? variantQueue.idOf(variant.id) : null };
  };

  const load = async (): Promise<MarkdownCopy | undefined> => {
    const { isEverythingStored, variantId } = await settle();
    if (variantId === undefined) {
      throw new NotStoredError(variantNotStored);
    }
    const answer = await queryClient.fetchQuery({ ...projectExportQuery(projectId, variantId, ticks.has('documents')), staleTime: 0 }).catch((error: unknown) => {
      if (isVariantGone(error, variantId)) {
        void queryClient.invalidateQueries({ queryKey: projectKeys.variants(projectId) });
        throw new NotStoredError(exportTexts.variantGone);
      }
      throw error;
    });
    const content = buildExport(answer, ticks, unit, note);
    return content.sections.length === 0 ? undefined : { text: toMarkdown(content), outdatedCount: content.outdatedCount, isEverythingStored };
  };

  const showResult = (result: CopyMarkdownResult) => {
    switch (result.kind) {
      case 'copied':
        toast.success({ title: 'Markdown copied', description: describeCopy(result.copy) });
        break;
      case 'refused':
        setRefusedCopy(result.copy);
        setIsDialogOpen(true);
        break;
      case 'empty':
        toast.error({ title: nothingExported, description: exportTexts.nothingToExport });
        break;
      case 'failed':
        if (result.error instanceof ApiError && result.error.status === 404) {
          setIsProjectGone(true);
        } else {
          toast.error({ title: nothingExported, description: describeFailure(result.error) });
        }
    }
  };

  return {
    running,
    /** The server no longer knows the project, or the person is no longer a member */
    isProjectGone,
    /** Call it directly in the click, or the browser refuses the clipboard */
    copy: async () => {
      if (isRunning.current) {
        return;
      }
      isRunning.current = true;
      setRunning('markdown');
      const result = await copyMarkdown(load);
      isRunning.current = false;
      setRunning(undefined);
      showResult(result);
    },
    /** Opens the report, which loads what is stored by then and prints itself */
    exportPdf: async () => {
      if (isRunning.current) {
        return;
      }
      isRunning.current = true;
      setRunning('pdf');
      const { isEverythingStored, variantId } = await settle();
      isRunning.current = false;
      setRunning(undefined);
      if (variantId === undefined) {
        toast.error({ title: nothingExported, description: variantNotStored });
        return;
      }
      // Whoever opened another page while changes were stored is not taken away from it
      if (isOpen.current) {
        setPrintRequest({ isEverythingStored });
        await navigate({
          to: '/projects/$projectId/export/report',
          params: { projectId },
          search: { parts: partsToText(ticks), ...(variantId !== null && { variant: variantId }) },
          state: { focusHeading: true },
        });
      }
    },
    /** For `CopyByHandDialog`. It keeps its text while it fades out */
    byHand: {
      open: isDialogOpen,
      onOpenChange: setIsDialogOpen,
      text: refusedCopy?.text ?? '',
      onTryAgain: async () => {
        const result = await copyMarkdown(() => Promise.resolve(refusedCopy));
        if (result.kind !== 'copied') {
          return false;
        }
        setIsDialogOpen(false);
        showResult(result);
        return true;
      },
    },
  };
}

const nothingExported = 'Nothing was exported';
const variantNotStored = 'The chosen variant is not stored.';

const describeCopy = ({ text, outdatedCount, isEverythingStored }: MarkdownCopy): string =>
  [
    `${formatNumber(text.length)} ${wordFor(text.length, 'character', 'characters')}.`,
    ...(outdatedCount > 0
      ? [`${formatNumber(outdatedCount)} outdated ${wordFor(outdatedCount, 'document was', 'documents were')} left out.`]
      : []),
    ...(isEverythingStored ? [] : [exportTexts.changesMissing]),
  ].join(' ');

function describeFailure(error: unknown): string {
  if (error instanceof NotStoredError) {
    return error.message;
  }
  if (!(error instanceof ApiError)) {
    return 'The server could not be reached. Try again.';
  }
  return error.status === 401
    ? 'Your session has ended. Sign in again, then repeat the export.'
    : 'The server could not put the export together. Try again.';
}
