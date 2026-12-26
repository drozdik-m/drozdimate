import { Field as BaseField } from '@base-ui/react/field';
import { CircleAlert } from 'lucide-react';
import type { Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import styles from './Field.module.scss';

// Thin styled wrappers over the Base UI Field parts. Base UI wires the label, description and error
// to the control; these only add classes and the required marker.

type WithClassName<Props> = Omit<Props, 'className'> & { className?: string };

export function FieldRoot({ className, ...props }: WithClassName<BaseField.Root.Props>) {
  return <BaseField.Root {...props} className={cx(styles.Root, className)} />;
}

export interface FieldLabelProps extends WithClassName<BaseField.Label.Props> {
  /** Shows an asterisk; set `required` on the control too, which is what screen readers announce */
  required?: boolean;
}

export function FieldLabel({ required = false, className, children, ...props }: FieldLabelProps) {
  return (
    <BaseField.Label {...props} className={cx(styles.Label, className)}>
      {children}
      {required && (
        <span className={styles.required} aria-hidden="true">
          *
        </span>
      )}
    </BaseField.Label>
  );
}

export interface FieldControlProps extends WithClassName<Omit<BaseField.Control.Props, 'size'>> {
  size?: Size;
}

export function FieldControl({ size = 'md', className, ...props }: FieldControlProps) {
  return <BaseField.Control {...props} className={cx(styles.Control, styles[size], className)} />;
}

// A `div` instead of the default `p`, so a description can have paragraphs and lists
export function FieldDescription({ className, ...props }: WithClassName<BaseField.Description.Props>) {
  return <BaseField.Description render={<div />} {...props} className={cx(styles.Description, className)} />;
}

export function FieldError({ className, children, ...props }: WithClassName<BaseField.Error.Props>) {
  return (
    <BaseField.Error {...props} className={cx(styles.Error, className)}>
      <CircleAlert className={styles.ErrorIcon} aria-hidden="true" />
      <span>{children}</span>
    </BaseField.Error>
  );
}
