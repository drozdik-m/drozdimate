import type { ComponentPropsWithRef } from 'react';
import { cx } from '@/lib/cx';
import styles from './Field.module.scss';

export interface TextAreaProps extends Omit<ComponentPropsWithRef<'textarea'>, 'className'> {
  /** A monospaced font, for text with structure such as Markdown */
  monospace?: boolean;
  className?: string;
}

/**
 * A styled multi-line text box for use outside a Field, named with aria-label.
 * It grows with its content up to most of the screen height, then scrolls.
 */
export function TextArea({ monospace = false, className, ...props }: TextAreaProps) {
  return <textarea {...props} className={cx(styles.Control, styles.TextArea, monospace && styles.monospace, className)} />;
}
