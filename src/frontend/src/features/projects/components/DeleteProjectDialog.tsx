import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import styles from './DeleteProjectDialog.module.scss';

export interface DeleteProjectDialogProps {
  projectName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once when the person confirms at step 2 */
  onConfirm: () => void;
  /** The deletion request is running: progress shows and the dialog cannot be dismissed */
  pending?: boolean;
  /** Why the last attempt failed; the dialog stays open */
  error?: string;
}

/**
 * Two-step confirmation for deleting a project (research R-14, FR-029, FR-030).
 * Step 1 warns; step 2 asks for the exact name. Closing at either step leaves the project untouched
 * and the next opening starts again at step 1.
 */
export function DeleteProjectDialog({ projectName, open, onOpenChange, onConfirm, pending = false, error }: DeleteProjectDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typedName, setTypedName] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Exact, ordinal comparison: case and spaces must match (spec edge case)
  const nameMatches = typedName === projectName;

  useEffect(() => {
    if (step === 2) {
      nameInputRef.current?.focus();
    }
  }, [step]);

  const reset = () => {
    setStep(1);
    setTypedName('');
  };

  const confirm = (event: FormEvent) => {
    event.preventDefault();
    if (nameMatches && !pending) {
      onConfirm();
    }
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        // A running request cannot be abandoned from the dialog
        if (!pending) {
          onOpenChange(next);
        }
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          reset();
        }
      }}
    >
      <AlertDialog.Popup tone="danger">
        <AlertDialog.Title>Delete {projectName}?</AlertDialog.Title>

        {step === 1 ? (
          <>
            <AlertDialog.Description>
              This permanently deletes the project for every member. It cannot be undone.
            </AlertDialog.Description>
            <AlertDialog.Actions>
              <AlertDialog.Close>Cancel</AlertDialog.Close>
              <Button variant="danger" onClick={() => setStep(2)}>
                Continue
              </Button>
            </AlertDialog.Actions>
          </>
        ) : (
          <form className={styles.Form} onSubmit={confirm} noValidate>
            <AlertDialog.Description>
              To confirm, type the project name exactly as shown:{' '}
              <span className={styles.Name}>{projectName}</span>
            </AlertDialog.Description>
            <TextField
              ref={nameInputRef}
              label="Type the project name to confirm"
              value={typedName}
              onValueChange={(value) => setTypedName(String(value))}
              readOnly={pending}
              autoComplete="off"
              spellCheck={false}
            />
            {error && (
              <p className={styles.Error} role="alert">
                {error}
              </p>
            )}
            <AlertDialog.Actions>
              <AlertDialog.Close disabled={pending}>Cancel</AlertDialog.Close>
              <Button type="submit" variant="danger" disabled={!nameMatches} loading={pending}>
                Delete project
              </Button>
            </AlertDialog.Actions>
          </form>
        )}
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
