import { ClipboardCopy } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { copyContext, type ProjectContext } from '../documents/copyContext';
import styles from './CopyContextButton.module.scss';

export interface CopyContextButtonProps {
  /** Loads the context as stored now; called once per click */
  onLoad: () => Promise<ProjectContext>;
  /** There is a document that is not outdated. Without one the button says why it is unavailable */
  hasCurrentDocument: boolean;
}

const nothingToCopy = 'All documents are marked as outdated.';

const count = (value: number, noun: string) => `${value.toLocaleString('en')} ${noun}${value === 1 ? '' : 's'}`;

function describeCopy({ text, documentCount, outdatedCount }: ProjectContext): string {
  const copied = `${count(documentCount, 'document')}, ${count(text.length, 'character')}.`;
  if (outdatedCount === 0) {
    return copied;
  }
  return `${copied} ${count(outdatedCount, 'outdated document')} ${outdatedCount === 1 ? 'was' : 'were'} left out.`;
}

function describeFailure(error: unknown): string {
  if (error instanceof ApiError) {
    return error.code === 'ProjectContextEmpty' ? nothingToCopy : 'The server could not put the context together. Try again.';
  }
  return 'The server could not be reached. Try again.';
}

/** Puts all current documents into the clipboard as one text for an AI assistant (FR-026 to FR-028) */
export function CopyContextButton({ onLoad, hasCurrentDocument }: CopyContextButtonProps) {
  const toast = useToast();
  const reasonId = useId();
  const [copying, setCopying] = useState(false);
  // Set at once, so a second click cannot start before the button shows progress
  const running = useRef(false);

  const copy = async () => {
    if (running.current) {
      return;
    }
    running.current = true;
    setCopying(true);
    const result = await copyContext(onLoad);
    running.current = false;
    setCopying(false);

    if (result.kind === 'copied') {
      toast.success({ title: 'Context copied', description: describeCopy(result.context) });
    } else {
      toast.error({
        title: 'The context was not copied',
        description:
          result.kind === 'refused'
            ? 'The browser refused access to the clipboard. Allow it for this page and try again.'
            : describeFailure(result.error),
      });
    }
  };

  return (
    <div className={styles.Root}>
      <Button
        variant="secondary"
        iconStart={<ClipboardCopy />}
        loading={copying}
        disabled={!hasCurrentDocument}
        focusableWhenDisabled
        aria-describedby={hasCurrentDocument ? undefined : reasonId}
        onClick={() => void copy()}
      >
        Copy context for AI
      </Button>
      {!hasCurrentDocument && (
        <p id={reasonId} className={styles.Reason}>
          {nothingToCopy}
        </p>
      )}
    </div>
  );
}
