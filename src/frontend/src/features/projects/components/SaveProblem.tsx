import { Link as RouterLink } from '@tanstack/react-router';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { Link } from '@/components/ui/Link';
import styles from './SaveProblem.module.scss';
import type { SaveProblem } from './toSaveProblem';

/** What was saved: the project itself, one of its areas, its estimation settings, its warranty, or one of its documents */
export type SaveSubject = 'project' | 'area' | 'estimation' | 'warranty' | 'document';

export interface SaveProblemMessageProps {
  problem: SaveProblem;
  /** Asks to replace the typed value with the latest saved one */
  onLoadLatest: () => void;
  subject?: SaveSubject;
  /** For `documentGone`: stores the typed texts as another document */
  onSaveAsNew?: () => void;
  /** For `documentGone`: gives up the typed texts */
  onDiscard?: () => void;
  /** The typed texts are being stored as another document */
  savingAsNew?: boolean;
}

const changedText: Record<SaveSubject, string> = {
  project: 'Someone saved this project after you opened it, so your change was not saved. It is still in the form.',
  area: 'Someone changed this area after you opened it, so your change was not saved. It is still in the row.',
  estimation: 'Someone changed these settings after you opened them, so your change was not saved. It is still in the form.',
  warranty: 'Someone changed the warranty after you opened it, so your change was not saved. It is still in the form.',
  document: 'Someone changed this document after you opened it, so your change was not saved. It is still in the form.',
};

/** The message under a project form or an area row after a failed save; the typed value always stays */
export function SaveProblemMessage({
  problem,
  onLoadLatest,
  subject = 'project',
  onSaveAsNew,
  onDiscard,
  savingAsNew = false,
}: SaveProblemMessageProps) {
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
      {problem.kind === 'documentGone' && (
        <>
          <p>Someone deleted this document. Your texts are still in the form.</p>
          <div className={styles.Actions}>
            <Button size="sm" loading={savingAsNew} onClick={onSaveAsNew}>
              Save as new document
            </Button>
            <Button variant="secondary" size="sm" disabled={savingAsNew} onClick={onDiscard}>
              Discard
            </Button>
          </div>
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
  warranty: 'This replaces the number in this form with the warranty as saved now.',
  document: 'This replaces the four texts in this form with the document as saved now. Copy your texts first if you want to keep them.',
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
