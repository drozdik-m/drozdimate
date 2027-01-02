import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import styles from './DeleteProjectAreaDialog.module.scss';

export interface DeleteVariantDialogProps {
  /** The stored name of the variant */
  variantName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms */
  onConfirm: () => void;
  /** The delete request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/** Asks before a variant is deleted, and says that no work goes with it (FR-009) */
export function DeleteVariantDialog({ variantName, open, onOpenChange, onConfirm, pending = false, error }: DeleteVariantDialogProps) {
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
        <AlertDialog.Title>Delete “{variantName}”?</AlertDialog.Title>
        <AlertDialog.Description>No work is deleted, only this choice of modules. This cannot be undone.</AlertDialog.Description>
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
            Delete variant
          </Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
