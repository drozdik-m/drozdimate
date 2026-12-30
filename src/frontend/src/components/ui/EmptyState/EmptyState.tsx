import { useId, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { plainNumber } from '@/lib/numbers';
import styles from './EmptyState.module.scss';

export interface EmptyStateProps {
  title: string;
  /** Heading level; pick the one that fits the page outline */
  level?: 2 | 3;
  /** One or two sentences on what goes here and how to start */
  children?: ReactNode;
  /** The first step, usually one Button */
  action?: ReactNode;
  /** Layout only, such as margin */
  className?: string;
}

/** Fills a place that has no content yet and says how to add some */
export function EmptyState({ title, level = 2, children, action, className }: EmptyStateProps) {
  const Heading: `h${typeof level}` = `h${plainNumber(level)}`;
  const titleId = useId();

  return (
    // Named by its title, so it is a landmark region screen-reader users can jump to
    <section className={cx(styles.Root, className)} aria-labelledby={titleId}>
      <Heading id={titleId} className={styles.Title}>
        {title}
      </Heading>
      {children && <div className={styles.Text}>{children}</div>}
      {action && <div className={styles.Action}>{action}</div>}
    </section>
  );
}
