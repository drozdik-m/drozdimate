import { LoaderCircle } from 'lucide-react';
import { cx } from '@/lib/cx';
import styles from './LoadingState.module.scss';

export interface LoadingStateProps {
  /** Shown next to the spinner; without it, screen readers still hear "Loading" */
  label?: string;
  /** Layout only, such as margin */
  className?: string;
}

/** Tells everyone, including screen-reader users, that content is on its way */
export function LoadingState({ label, className }: LoadingStateProps) {
  return (
    <div role="status" className={cx(styles.Root, className)}>
      <LoaderCircle className={styles.Spinner} aria-hidden="true" />
      {label ? <span>{label}</span> : <span className={styles.SrOnly}>Loading</span>}
    </div>
  );
}
