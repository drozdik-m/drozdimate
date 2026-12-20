import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Field as BaseField } from '@base-ui/react/field';
import { Check, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Field } from '@/components/ui/Field';
import styles from './Checkbox.module.scss';

export interface CheckboxProps extends Omit<BaseCheckbox.Root.Props, 'className'> {
  /** The label text; clicking it toggles the box */
  children: ReactNode;
  description?: ReactNode;
  /** When set, the checkbox is invalid and shows this message */
  error?: string;
  /** Goes on Field.Root */
  className?: string;
}

export function Checkbox({ children, description, error, className, disabled, indeterminate, ...props }: CheckboxProps) {
  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      {/* Base UI's own label: the Field label class is for stacked text fields, this one is a row */}
      <BaseField.Label className={styles.Label}>
        <BaseCheckbox.Root {...props} disabled={disabled} indeterminate={indeterminate} className={styles.Checkbox}>
          <BaseCheckbox.Indicator className={styles.Indicator}>
            {indeterminate ? <Minus aria-hidden="true" /> : <Check aria-hidden="true" />}
          </BaseCheckbox.Indicator>
        </BaseCheckbox.Root>
        <span className={styles.Text}>{children}</span>
      </BaseField.Label>
      {description && <Field.Description className={styles.Message}>{description}</Field.Description>}
      {error && (
        <Field.Error className={styles.Message} match>
          {error}
        </Field.Error>
      )}
    </Field.Root>
  );
}
