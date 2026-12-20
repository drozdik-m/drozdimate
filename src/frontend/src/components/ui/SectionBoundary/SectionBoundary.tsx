import { CatchBoundary } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';

export interface SectionBoundaryProps {
  /** What failed, in plain words */
  message?: string;
  /** Runs before the section renders again, for example to reset a failed query */
  onRetry?: () => void;
  /** Also offers "Reload page", for parts that a re-render alone cannot fix */
  reload?: boolean;
  children: ReactNode;
}

/**
 * Keeps a failure inside one part of the page: the part shows an `InlineError`, the rest keeps working.
 * "Try again" renders the part again.
 */
export function SectionBoundary({ message, onRetry, reload = false, children }: SectionBoundaryProps) {
  // A new key makes CatchBoundary forget the error
  const [attempt, setAttempt] = useState(0);

  return (
    <CatchBoundary
      getResetKey={() => attempt}
      errorComponent={() => (
        <InlineError
          message={message}
          reload={reload}
          onRetry={() => {
            onRetry?.();
            setAttempt((value) => value + 1);
          }}
        />
      )}
    >
      {children}
    </CatchBoundary>
  );
}
