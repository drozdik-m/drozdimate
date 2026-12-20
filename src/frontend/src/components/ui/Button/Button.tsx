import { Button as BaseButton } from '@base-ui/react/button';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import { useId, type ReactElement, type ReactNode } from 'react';
import type { ButtonVariant, Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './Button.module.scss';
import { buttonClassName } from './buttonClassName';

export interface ButtonProps extends Omit<BaseButton.Props, 'className' | 'render' | 'nativeButton'> {
  variant?: ButtonVariant;
  size?: Size;
  /** Shows a spinner, keeps focus, ignores activation and sets aria-busy */
  loading?: boolean;
  fullWidth?: boolean;
  /** A lucide icon before the label; hidden from assistive technology */
  iconStart?: ReactElement;
  iconEnd?: ReactElement;
  /** Layout only, such as margin or grid placement */
  className?: string;
  children: ReactNode;
}

export function ButtonIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx(styles.Icon, className)} aria-hidden="true">
      {children}
    </span>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  iconStart,
  iconEnd,
  className,
  children,
  type = 'button',
  disabled,
  focusableWhenDisabled,
  ...props
}: ButtonProps) {
  const labelId = useId();
  // Loading replaces the leading icon; danger always leads with the warning icon
  const leading = loading ? <LoaderCircle className={styles.spinner} /> : iconStart;

  return (
    <BaseButton
      {...props}
      type={type}
      className={buttonClassName({ variant, size, fullWidth, className })}
      // Base UI "Loading states": disabled but still focusable, named by the visible label
      disabled={disabled || loading}
      focusableWhenDisabled={focusableWhenDisabled || loading}
      aria-busy={loading || undefined}
      aria-labelledby={loading ? labelId : props['aria-labelledby']}
    >
      {variant === 'danger' && (
        <ButtonIcon>
          <CircleAlert />
        </ButtonIcon>
      )}
      {leading && <ButtonIcon>{leading}</ButtonIcon>}
      <span id={labelId} className={styles.Label}>
        {children}
      </span>
      {iconEnd && <ButtonIcon>{iconEnd}</ButtonIcon>}
    </BaseButton>
  );
}
