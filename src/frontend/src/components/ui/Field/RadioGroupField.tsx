import { Field as BaseField } from '@base-ui/react/field';
import { Fieldset } from '@base-ui/react/fieldset';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import type { FocusEventHandler, ReactNode } from 'react';
import { Field } from './Field';
import fieldStyles from './Field.module.scss';
import styles from './RadioGroupField.module.scss';

export interface RadioGroupOption<Value extends string | number> {
  value: Value;
  label: string;
  /** A sign before the label, such as the color it names. Hidden from assistive technology */
  icon?: ReactNode;
}

export interface RadioGroupFieldProps<Value extends string | number> {
  label: string;
  /** The choices, all visible at once; for more than about five, use another control */
  options: readonly RadioGroupOption<Value>[];
  /** The chosen one, or `null` while nothing is chosen */
  value: Value | null;
  onValueChange: (value: Value) => void;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  /** Focus left the whole group, for forms that track when a field was left */
  onBlur?: () => void;
  /** Goes on Field.Root */
  className?: string;
}

/** Label, one choice out of a few, an optional description and error. The arrow keys change the choice */
export function RadioGroupField<Value extends string | number>({
  label,
  options,
  value,
  onValueChange,
  description,
  error,
  required,
  disabled,
  name,
  onBlur,
  className,
}: RadioGroupFieldProps<Value>) {
  const handleBlur: FocusEventHandler<HTMLElement> = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      onBlur?.();
    }
  };

  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      <Fieldset.Root
        className={styles.Group}
        render={<RadioGroup<Value | null> value={value} onValueChange={(next) => next !== null && onValueChange(next)} name={name} required={required} />}
        onBlur={handleBlur}
      >
        <Fieldset.Legend className={fieldStyles.Label}>
          {label}
          {required && (
            <span className={fieldStyles.required} aria-hidden="true">
              *
            </span>
          )}
        </Fieldset.Legend>
        <div className={styles.Options}>
          {options.map((option) => (
            <BaseField.Item key={option.value} className={styles.Option}>
              <BaseField.Label className={styles.OptionLabel}>
                <Radio.Root value={option.value} className={styles.Radio}>
                  <Radio.Indicator className={styles.Indicator} />
                </Radio.Root>
                {option.icon}
                <span className={styles.Text}>{option.label}</span>
              </BaseField.Label>
            </BaseField.Item>
          ))}
        </div>
      </Fieldset.Root>
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}
