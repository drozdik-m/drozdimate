import { ClipboardCopy } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { formatNumber } from '@/lib/numbers';
import { copyContext, type ProjectContext } from '../documents/copyContext';
import styles from './CopyContextButton.module.scss';

export interface CopyContextButtonProps {
  /** Loads the context as stored now; called once per click */
  onLoad: () => Promise<ProjectContext>;
  /** All documents are outdated and there is no boundary. The button is then unavailable and says why */
  nothingToCopy: boolean;
}

const nothingToCopyReason = 'All documents are marked as outdated and there are no boundaries.';

const count = (value: number, noun: string, plural = `${noun}s`) => `${formatNumber(value)} ${value === 1 ? noun : plural}`;

function describeCopy({ text, documentCount, boundaryCount, outdatedCount }: ProjectContext): string {
  const parts = [
    documentCount > 0 && count(documentCount, 'document'),
    boundaryCount > 0 && count(boundaryCount, 'boundary', 'boundaries'),
    count(text.length, 'character'),
  ];
  const copied = `${parts.filter(Boolean).join(', ')}.`;
  if (outdatedCount === 0) {
    return copied;
  }
  return `${copied} ${count(outdatedCount, 'outdated document')} ${outdatedCount === 1 ? 'was' : 'were'} left out.`;
}

function describeFailure(error: unknown): string {
  if (error instanceof ApiError) {
    return error.code === 'ProjectContextEmpty' ? nothingToCopyReason : 'The server could not put the context together. Try again.';
  }
  return 'The server could not be reached. Try again.';
}

/** Puts all boundaries and current documents into the clipboard as one text for an AI assistant (009 FR-026 to FR-028, 010 FR-014) */
export function CopyContextButton({ onLoad, nothingToCopy }: CopyContextButtonProps) {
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
        disabled={nothingToCopy}
        focusableWhenDisabled
        aria-describedby={nothingToCopy ? reasonId : undefined}
        onClick={() => void copy()}
      >
        Copy context for AI
      </Button>
      {nothingToCopy && (
        <p id={reasonId} className={styles.Reason}>
          {nothingToCopyReason}
        </p>
      )}
    </div>
  );
}
