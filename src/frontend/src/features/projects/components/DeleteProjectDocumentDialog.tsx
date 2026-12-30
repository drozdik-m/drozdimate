import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatNumber } from '@/lib/numbers';
import styles from './DeleteProjectDocumentDialog.module.scss';

export interface DeleteProjectDocumentDialogProps {
  /** The stored name of the document */
  documentName: string;
  /** How many boundaries have the document as their source; `undefined` while it is not known, and then nothing can be deleted */
  boundaryCount: number | undefined;
  /** Set when the boundaries could not be loaded */
  onRetryCount?: () => void;
  /** They are being loaded once more */
  retryingCount?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms */
  onConfirm: () => void;
  /** The delete request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/** Asks before a document is deleted, naming it (009 FR-016), and says how many boundaries lose their source (010 research R-18) */
export function DeleteProjectDocumentDialog({
  documentName,
  boundaryCount,
  onRetryCount,
  retryingCount = false,
  open,
  onOpenChange,
  onConfirm,
  pending = false,
  error,
}: DeleteProjectDocumentDialogProps) {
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
        <AlertDialog.Title>Delete the document &quot;{documentName}&quot;?</AlertDialog.Title>
        <AlertDialog.Description>
          The document is deleted permanently for every member of the project. It cannot be undone.
          {boundaryCount === 1 && ' 1 boundary will lose its source.'}
          {boundaryCount !== undefined && boundaryCount > 1 && ` ${formatNumber(boundaryCount)} boundaries will lose their source.`}
        </AlertDialog.Description>
        {boundaryCount === undefined &&
          (onRetryCount ? (
            <InlineError
              message="The boundaries could not be loaded, so it is not known which of them would lose their source."
              onRetry={onRetryCount}
              retrying={retryingCount}
            />
          ) : (
            <LoadingState label="Looking for boundaries with this source…" />
          ))}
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
            disabled={boundaryCount === undefined}
            onClick={() => {
              if (!pending) {
                onConfirm();
              }
            }}
          >
            Delete document
          </Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
