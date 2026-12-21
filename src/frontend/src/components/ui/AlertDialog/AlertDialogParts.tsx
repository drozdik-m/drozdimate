import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { buttonClassName } from '@/components/ui/Button/buttonClassName';
import type { ButtonVariant } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './AlertDialog.module.scss';

// Styled wrappers over the Base UI AlertDialog parts. Base UI traps focus, returns it on close,
// closes on Escape and labels the popup with its Title and Description.

type WithClassName<Props> = Omit<Props, 'className'> & { className?: string };

export interface AlertDialogPopupProps extends WithClassName<BaseAlertDialog.Popup.Props> {
  /** danger adds a danger accent for destructive confirmations */
  tone?: 'default' | 'danger';
  children: ReactNode;
}

/** The dialog box with its backdrop, rendered in a portal */
export function AlertDialogPopup({ tone = 'default', className, children, ...props }: AlertDialogPopupProps) {
  return (
    <BaseAlertDialog.Portal>
      <BaseAlertDialog.Backdrop className={styles.Backdrop} />
      <BaseAlertDialog.Popup {...props} className={cx(styles.Popup, tone === 'danger' && styles.danger, className)}>
        {children}
      </BaseAlertDialog.Popup>
    </BaseAlertDialog.Portal>
  );
}

export function AlertDialogTitle({ className, ...props }: WithClassName<BaseAlertDialog.Title.Props>) {
  return <BaseAlertDialog.Title {...props} className={cx(styles.Title, className)} />;
}

export function AlertDialogDescription({ className, ...props }: WithClassName<BaseAlertDialog.Description.Props>) {
  return <BaseAlertDialog.Description {...props} className={cx(styles.Description, className)} />;
}

/** The row of buttons at the bottom; the main action goes last */
export function AlertDialogActions({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div {...props} className={cx(styles.Actions, className)} />;
}

export interface AlertDialogCloseProps extends WithClassName<BaseAlertDialog.Close.Props> {
  variant?: Exclude<ButtonVariant, 'danger'>;
}

/** A button that closes the dialog, styled like Button; usually "Cancel" */
export function AlertDialogClose({ variant = 'secondary', className, ...props }: AlertDialogCloseProps) {
  return <BaseAlertDialog.Close {...props} className={buttonClassName({ variant, size: 'md', className })} />;
}
