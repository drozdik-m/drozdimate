import type { Field as BaseField } from '@base-ui/react/field';
import type { ReactNode } from 'react';
import type { Size } from '@/components/ui/types';
import { Field } from './Field';
import styles from './Field.module.scss';

export interface TextFieldProps extends Omit<BaseField.Control.Props, 'className' | 'size'> {
  label: string;
  /** Read only by screen readers after the label, such as the row the field belongs to: "Name" becomes "Name of Analysis" */
  labelContext?: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  required?: boolean;
  disabled?: boolean;
  size?: Size;
  /** Goes on Field.Root */
  className?: string;
}

/** The common case of the Field parts: label, single-line input, optional description and error */
export function TextField({ label, labelContext, description, error, required, disabled, size, className, ...props }: TextFieldProps) {
  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      <Field.Label required={required}>
        {label}
        {labelContext && <span className={styles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      <Field.Control {...props} size={size} required={required} />
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}
