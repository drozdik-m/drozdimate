import type { ButtonVariant, Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './Button.module.scss';

interface ButtonClassOptions {
  variant: ButtonVariant;
  size: Size;
  fullWidth?: boolean;
  square?: boolean;
  className?: string;
}

/** Module classes shared by Button, IconButton and ButtonLink; the caller's className goes last */
export function buttonClassName({ variant, size, fullWidth, square, className }: ButtonClassOptions): string {
  return cx(styles.Button, styles[variant], styles[size], fullWidth && styles.fullWidth, square && styles.square, className);
}
