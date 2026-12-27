import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import styles from './DeleteProjectDocumentDialog.module.scss';

export interface DeleteProjectDocumentDialogProps {
  /** The stored name of the document */
  documentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms */
  onConfirm: () => void;
  /** The delete request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/** Asks before a document is deleted, naming it (FR-016) */
export function DeleteProjectDocumentDialog({
  documentName,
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
        </AlertDialog.Description>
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
