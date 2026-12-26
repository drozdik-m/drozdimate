import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Prose.module.scss';

export interface ProseProps {
  /** Plain elements such as `p`, `ul`, `table` and `code`; they need no classes */
  children: ReactNode;
  /** `sm` for notes and for guidance beside a field */
  size?: 'sm' | 'md';
  /** Layout only, such as margin */
  className?: string;
}

/** The typography of running text: paragraphs, lists, tables, formulas and headings with their spacing */
export function Prose({ children, size = 'md', className }: ProseProps) {
  return <div className={cx(styles.Root, size === 'sm' && styles.sm, className)}>{children}</div>;
}

export interface ProseTableProps {
  /** The rows, as in a `table` */
  children: ReactNode;
  /** Names the box the table scrolls in */
  label?: string;
}

/** A table that can be wider than the text: it scrolls inside its own box instead of widening the page */
export function ProseTable({ children, label = 'Table' }: ProseTableProps) {
  return (
    // A scrollable region must be reachable by keyboard; the label names it for screen readers
    <div className={styles.TableScroll} tabIndex={0} role="region" aria-label={label}>
      <table>{children}</table>
    </div>
  );
}
