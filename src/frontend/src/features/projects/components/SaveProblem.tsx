import { Link as RouterLink } from '@tanstack/react-router';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { Link } from '@/components/ui/Link';
import styles from './SaveProblem.module.scss';
import type { SaveProblem } from './toSaveProblem';

export interface SaveProblemMessageProps {
  problem: SaveProblem;
  /** Asks to replace the typed value with the latest saved one */
  onLoadLatest: () => void;
}

/** The message under a project form after a failed save; the typed value always stays */
export function SaveProblemMessage({ problem, onLoadLatest }: SaveProblemMessageProps) {
  return (
    <div className={styles.Root} role="alert">
      {problem.kind === 'changed' && (
        <>
          <p>Someone saved this project after you opened it, so your change was not saved. It is still in the form.</p>
          <Button variant="secondary" size="sm" onClick={onLoadLatest}>
            Load latest version
          </Button>
        </>
      )}
      {problem.kind === 'gone' && (
        <>
          <p>This project no longer exists, or you are no longer a member. Your change was not saved.</p>
          <Link href="/" render={<RouterLink to="/" />}>
            Go to your projects
          </Link>
        </>
      )}
      {problem.kind === 'failed' && <p>{problem.message}</p>}
    </div>
  );
}

export interface LoadLatestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

/** Confirms replacing the typed value with the latest saved one (FR-033) */
export function LoadLatestDialog({ open, onOpenChange, onConfirm }: LoadLatestDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Popup>
        <AlertDialog.Title>Load the latest version?</AlertDialog.Title>
        <AlertDialog.Description>
          This replaces what you typed with the project as saved now. Copy your text first if you want to keep it.
        </AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>Cancel</AlertDialog.Close>
          <Button onClick={onConfirm}>Load latest version</Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
