import { Input as BaseInput } from '@base-ui/react/input';
import type { Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './Field.module.scss';

export interface InputProps extends Omit<BaseInput.Props, 'className' | 'size'> {
  size?: Size;
  className?: string;
}

/** A styled text input for use outside a Field, such as a search box named with aria-label */
export function Input({ size = 'md', className, ...props }: InputProps) {
  return <BaseInput {...props} className={cx(styles.Control, styles[size], className)} />;
}
