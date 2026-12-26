import { Link as RouterLink } from '@tanstack/react-router';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { Link } from '@/components/ui/Link';
import styles from './SaveProblem.module.scss';
import type { SaveProblem } from './toSaveProblem';

/** What was saved: the project itself, one of its areas, or its estimation settings */
export type SaveSubject = 'project' | 'area' | 'estimation';

export interface SaveProblemMessageProps {
  problem: SaveProblem;
  /** Asks to replace the typed value with the latest saved one */
  onLoadLatest: () => void;
  subject?: SaveSubject;
}

const changedText: Record<SaveSubject, string> = {
  project: 'Someone saved this project after you opened it, so your change was not saved. It is still in the form.',
  area: 'Someone changed this area after you opened it, so your change was not saved. It is still in the row.',
  estimation: 'Someone changed these settings after you opened them, so your change was not saved. It is still in the form.',
};

/** The message under a project form or an area row after a failed save; the typed value always stays */
export function SaveProblemMessage({ problem, onLoadLatest, subject = 'project' }: SaveProblemMessageProps) {
  return (
    <div className={styles.Root} role="alert">
      {problem.kind === 'changed' && (
        <>
          <p>{changedText[subject]}</p>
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
  subject?: SaveSubject;
}

const replaceText: Record<SaveSubject, string> = {
  project: 'This replaces what you typed with the project as saved now. Copy your text first if you want to keep it.',
  area: 'This replaces what you typed in this row with the area as saved now. Copy your text first if you want to keep it.',
  estimation: 'This replaces the three values in this form with the settings as saved now.',
};

/** Confirms replacing the typed value with the latest saved one (FR-033) */
export function LoadLatestDialog({ open, onOpenChange, onConfirm, subject = 'project' }: LoadLatestDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Popup>
        <AlertDialog.Title>Load the latest version?</AlertDialog.Title>
        <AlertDialog.Description>{replaceText[subject]}</AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>Cancel</AlertDialog.Close>
          <Button onClick={onConfirm}>Load latest version</Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
