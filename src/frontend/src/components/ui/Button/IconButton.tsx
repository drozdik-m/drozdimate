import { Button as BaseButton } from '@base-ui/react/button';
import { LoaderCircle } from 'lucide-react';
import type { ReactElement } from 'react';
import { ButtonIcon, type ButtonProps } from './Button';
import styles from './Button.module.scss';
import { buttonClassName } from './buttonClassName';

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'iconStart' | 'iconEnd' | 'fullWidth'> {
  /** The accessible name; there is no visible text */
  label: string;
  /** A lucide icon; hidden from assistive technology */
  icon: ReactElement;
}

/**
 * A square button with one icon.
 * Danger only changes the colors: the square holds one icon, and the label carries the meaning.
 */
export function IconButton({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  loading = false,
  className,
  type = 'button',
  disabled,
  focusableWhenDisabled,
  ...props
}: IconButtonProps) {
  return (
    <BaseButton
      {...props}
      type={type}
      aria-label={label}
      className={buttonClassName({ variant, size, square: true, className })}
      disabled={disabled || loading}
      focusableWhenDisabled={focusableWhenDisabled || loading}
      aria-busy={loading || undefined}
    >
      <ButtonIcon>{loading ? <LoaderCircle className={styles.spinner} /> : icon}</ButtonIcon>
    </BaseButton>
  );
}
