import { CircleAlert, RefreshCw, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/lib/cx';
import { reloadPage } from '@/lib/reloadPage';
import styles from './InlineError.module.scss';

export interface InlineErrorProps {
  /** What failed, in plain words */
  message?: string;
  /** Shows "Try again", which calls this. Leave it out when a retry would be more trouble than it is worth. */
  onRetry?: () => void;
  /** True while the retry runs */
  retrying?: boolean;
  /** Shows "Reload page", which loads the whole page again */
  reload?: boolean;
  /** Layout only, such as margin */
  className?: string;
}

/** A failed part of a page, with optional ways to recover; the rest of the page keeps working */
export function InlineError({
  message = 'This part of the page could not be loaded.',
  onRetry,
  retrying = false,
  reload = false,
  className,
}: InlineErrorProps) {
  const hasActions = onRetry !== undefined || reload;

  return (
    <div role="alert" className={cx(styles.Root, className)}>
      <span className={styles.Icon} aria-hidden="true">
        <CircleAlert />
      </span>
      <p className={styles.Message}>{message}</p>
      {hasActions && (
        <div className={styles.Actions}>
          {onRetry && (
            <Button variant="secondary" size="sm" iconStart={<RotateCcw />} loading={retrying} onClick={onRetry}>
              Try again
            </Button>
          )}
          {reload && (
            <Button variant={onRetry ? 'ghost' : 'secondary'} size="sm" iconStart={<RefreshCw />} onClick={reloadPage}>
              Reload page
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
