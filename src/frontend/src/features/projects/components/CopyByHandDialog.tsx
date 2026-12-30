import { useRef, useState } from 'react';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { TextAreaField } from '@/components/ui/Field';
import styles from './CopyByHandDialog.module.scss';

export interface CopyByHandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The Markdown that could not be put into the clipboard */
  text: string;
  /** Copies the text. Resolves to whether it is in the clipboard now; the dialog says so when it is not */
  onTryAgain: () => Promise<boolean>;
}

/** Shows the whole Markdown selected, for when the browser refuses access to the clipboard (017 FR-019) */
export function CopyByHandDialog({ open, onOpenChange, text, onTryAgain }: CopyByHandDialogProps) {
  const fieldRef = useRef<HTMLElement>(null);
  const [isRefusedAgain, setIsRefusedAgain] = useState(false);

  const tryAgain = async () => {
    setIsRefusedAgain(false);
    if (!(await onTryAgain())) {
      setIsRefusedAgain(true);
      // Back to where the shortcut for copying works
      fieldRef.current?.focus();
    }
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setIsRefusedAgain(false);
        }
      }}
    >
      <AlertDialog.Popup className={styles.Popup} initialFocus={fieldRef}>
        <AlertDialog.Title>Copy the Markdown by hand</AlertDialog.Title>
        <AlertDialog.Description>
          The browser refused access to the clipboard. Press Ctrl+C, or Cmd+C on a Mac, to copy the selected text.
        </AlertDialog.Description>
        <TextAreaField
          ref={(field: HTMLElement | null) => {
            fieldRef.current = field;
          }}
          className={styles.Field}
          label="Markdown"
          value={text}
          readOnly
          monospace
          rows={12}
          onFocus={(event) => event.currentTarget.select()}
        />
        {/* Always there, so screen readers notice when the text appears */}
        <p className={styles.Refused} role="status">
          {isRefusedAgain && 'The browser refused access again.'}
        </p>
        <AlertDialog.Actions>
          <AlertDialog.Close>Close</AlertDialog.Close>
          <Button onClick={() => void tryAgain()}>Try again</Button>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
