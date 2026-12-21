import { useRef } from 'react';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';

export interface UnsavedChangesDialogProps {
  open: boolean;
  /** Keep the changes and stay on the form */
  onStay: () => void;
  /** Go on and lose the changes */
  onLeave: () => void;
}

/** Asks before navigation drops unsaved changes; Escape means "Stay" */
export function UnsavedChangesDialog({ open, onStay, onLeave }: UnsavedChangesDialogProps) {
  // Focus starts on the safe answer
  const stayRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onStay();
        }
      }}
    >
      <AlertDialog.Popup initialFocus={stayRef}>
        <AlertDialog.Title>Leave without saving?</AlertDialog.Title>
        <AlertDialog.Description>Your changes have not been saved. If you leave now, they are lost.</AlertDialog.Description>
        <AlertDialog.Actions>
          <Button variant="secondary" onClick={onLeave}>
            Leave without saving
          </Button>
          <AlertDialog.Close ref={stayRef} variant="primary">
            Stay
          </AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
