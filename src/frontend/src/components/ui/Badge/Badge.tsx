import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Badge.module.scss';

export interface BadgeProps {
  /** `muted` for a state that matters less than the text beside it. `low`, `medium` and `high` are the colors of the risk matrix */
  tone?: 'neutral' | 'muted' | 'low' | 'medium' | 'high';
  /** Layout only, such as margin */
  className?: string;
  children: ReactNode;
}

/** A short label for a state, such as "Outdated". It is text with a border, so the state never depends on color alone */
export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return <span className={cx(styles.Root, tone !== 'neutral' && styles[tone], className)}>{children}</span>;
}
