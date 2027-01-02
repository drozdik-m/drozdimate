import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { entryTexts, listText, type ModuleEntries } from '../variants/moduleTexts';
import styles from './DeleteProjectAreaDialog.module.scss';

export interface DeleteModuleDialogProps {
  /** The stored name of the module */
  moduleName: string;
  /** The entries that have it, its own or a followed one; `undefined` while they are not known, and then nothing can be deleted */
  entries: ModuleEntries | undefined;
  /** Set when the work items, risks or boundaries could not be loaded */
  onRetryEntries?: () => void;
  /** They are being loaded once more */
  retryingEntries?: boolean;
  /** More entries got the module after the dialog opened, so the last attempt was refused */
  hasGrown?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms */
  onConfirm: () => void;
  /** The delete request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/** Asks before a module is deleted, and says how many entries lose it and what that means for the variants (FR-007) */
export function DeleteModuleDialog({
  moduleName,
  entries,
  onRetryEntries,
  retryingEntries = false,
  hasGrown = false,
  open,
  onOpenChange,
  onConfirm,
  pending = false,
  error,
}: DeleteModuleDialogProps) {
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
        <AlertDialog.Title>Delete “{moduleName}”?</AlertDialog.Title>
        <AlertDialog.Description>
          {entries && lossText(entries)}This cannot be undone.
        </AlertDialog.Description>
        {entries === undefined &&
          (onRetryEntries ? (
            <InlineError
              message="The entries of the project could not be loaded, so it is not known which of them have this module."
              onRetry={onRetryEntries}
              retrying={retryingEntries}
            />
          ) : (
            <LoadingState label="Looking for entries with this module…" />
          ))}
        {hasGrown && entries && (
          <p className={styles.Error} role="alert">
            Someone assigned more entries to this module meanwhile. These are the new numbers. Nothing was deleted.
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
            disabled={entries === undefined}
            onClick={() => {
              if (!pending) {
                onConfirm();
              }
            }}
          >
            Delete module
          </Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}

function lossText(entries: ModuleEntries): string {
  const count = entries.workItemCount + entries.riskCount + entries.boundaryCount;
  if (count === 0) {
    return '';
  }
  return `${listText(entryTexts(entries))} will lose this module. ${
    count === 1
      ? 'It stays. Without another module, it will count in every variant. '
      : 'They stay. Those without another module will count in every variant. '
  }`;
}
