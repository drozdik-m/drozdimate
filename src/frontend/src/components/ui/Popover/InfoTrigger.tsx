import { Info } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';
import styles from './InfoTrigger.module.scss';

export interface InfoTriggerProps extends Omit<ComponentProps<'button'>, 'children' | 'type' | 'aria-label'> {
  /** The accessible name, such as "Show the description of Login" */
  label: string;
}

/**
 * The (i) that opens a `Popover`. It looks like a sign, not a button: no border, background or movement.
 * It is still a button underneath, so the keyboard and touch reach the text too.
 */
export function InfoTrigger({ label, className, ...props }: InfoTriggerProps) {
  return (
    <button {...props} type="button" aria-label={label} className={cx(styles.Info, className)}>
      <Info aria-hidden="true" />
    </button>
  );
}
