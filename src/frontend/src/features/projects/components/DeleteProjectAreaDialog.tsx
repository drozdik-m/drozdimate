import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatNumber } from '@/lib/numbers';
import styles from './DeleteProjectAreaDialog.module.scss';

export interface DeleteProjectAreaDialogProps {
  /** The stored name of the area */
  areaName: string;
  /** How many work items the area holds, on all levels; `undefined` while it is not known yet */
  workItemCount: number | undefined;
  /** How many risks are linked to a work item of the area; `undefined` while it is not known, and then nothing can be deleted */
  linkedRiskCount: number | undefined;
  /** Set when the risks could not be loaded */
  onRetryRisks?: () => void;
  /** They are being loaded once more */
  retryingRisks?: boolean;
  /** The count grew after the dialog opened, so the last attempt was refused */
  hasGrown?: boolean;
  /** The row has unsaved changes, which the delete throws away */
  hasUnsavedChanges?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms */
  onConfirm: () => void;
  /** The delete request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/** Asks before an area is deleted, naming it (004 FR-016), says what goes with it, and how many risks lose their link (012 FR-022) */
export function DeleteProjectAreaDialog({
  areaName,
  workItemCount,
  linkedRiskCount,
  onRetryRisks,
  retryingRisks = false,
  hasGrown = false,
  hasUnsavedChanges = false,
  open,
  onOpenChange,
  onConfirm,
  pending = false,
  error,
}: DeleteProjectAreaDialogProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        // A running request cannot be abandoned from the dialog
        if (!pending) {
          onOpenChange(next);
        }
      }}
    >
      <AlertDialog.Popup tone="danger">
        <AlertDialog.Title>Delete the area &quot;{areaName}&quot;?</AlertDialog.Title>
        <AlertDialog.Description>
          The area is deleted for every member of the project.
          {workItemCount === 1 && ' The work item in it is deleted too.'}
          {workItemCount !== undefined && workItemCount > 1 && ` The ${formatNumber(workItemCount)} work items in it are deleted too.`}
          {linkedRiskCount === 1 && ' 1 risk will lose its link to a work item.'}
          {linkedRiskCount !== undefined && linkedRiskCount > 1 && ` ${formatNumber(linkedRiskCount)} risks will lose their link to a work item.`} It cannot be
          undone.
          {hasUnsavedChanges && ' The unsaved changes in this row will be lost.'}
        </AlertDialog.Description>
        {workItemCount === undefined && !error && <LoadingState label="Counting the work items…" />}
        {linkedRiskCount === undefined &&
          (onRetryRisks ? (
            <InlineError
              message="The risks could not be loaded, so it is not known which of them would lose their link."
              onRetry={onRetryRisks}
              retrying={retryingRisks}
            />
          ) : (
            // One line of progress is enough
            workItemCount !== undefined && <LoadingState label="Looking for linked risks…" />
          ))}
        {hasGrown && workItemCount !== undefined && (
          <p className={styles.Error} role="alert">
            Someone added work items to this area meanwhile. There are now {formatNumber(workItemCount)}. Nothing was deleted.
          </p>
        )}
        {error && (
          <p className={styles.Error} role="alert">
            {error}
          </p>
        )}
        <AlertDialog.Actions>
          <AlertDialog.Close disabled={pending}>Cancel</AlertDialog.Close>
          <Button
            variant="danger"
            loading={pending}
            disabled={workItemCount === undefined || linkedRiskCount === undefined}
            onClick={() => {
              if (!pending) {
                onConfirm();
              }
            }}
          >
            Delete area
          </Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
