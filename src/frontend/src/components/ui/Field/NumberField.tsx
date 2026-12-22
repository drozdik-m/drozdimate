import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { Minus, Plus } from 'lucide-react';
import type { FocusEventHandler, KeyboardEventHandler, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Field } from './Field';
import styles from './Field.module.scss';

export interface NumberFieldProps
  extends Omit<
    BaseNumberField.Root.Props,
    'className' | 'render' | 'allowOutOfRange' | 'format' | 'children' | 'step' | 'largeStep' | 'onBlur' | 'onKeyDown'
  > {
  label: string;
  /** Read only by screen readers after the label and on the step buttons, such as the row the field belongs to */
  labelContext?: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  /** The amount the arrow keys and buttons change the value by; ten times as much with Shift */
  step?: number;
  /** A unit shown after the number, such as `%`; screen readers get it with the label */
  suffix?: string;
  required?: boolean;
  disabled?: boolean;
  /** Goes on the input, for forms that track when a field was left */
  onBlur?: FocusEventHandler<HTMLInputElement>;
  /** Goes on the input */
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  /** Goes on Field.Root */
  className?: string;
}

/**
 * Label, a whole-number input with buttons to step down and up, an optional unit, description and error.
 * Arrow keys step by `step` (1 unless set), with Shift by ten steps.
 * Values outside `min` and `max` and decimals are kept as typed, so the form can say what is wrong instead of the field silently changing them.
 * An empty field is `null`, not 0.
 */
export function NumberField({
  label,
  labelContext,
  description,
  error,
  suffix,
  required,
  disabled,
  onBlur,
  onKeyDown,
  className,
  step = 1,
  ...props
}: NumberFieldProps) {
  const stepName = labelContext ? `${label} of ${labelContext}` : label;

  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      <Field.Label required={required}>
        {label}
        {suffix && <span className={styles.SrOnly}> ({suffix})</span>}
        {labelContext && <span className={styles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      <BaseNumberField.Root
        {...props}
        step={step}
        largeStep={step * 10}
        required={required}
        disabled={disabled}
        allowOutOfRange
        // Whole numbers without grouping, so 1000 is not shown as 1,000
        format={{ useGrouping: false, maximumFractionDigits: 20 }}
        className={styles.NumberRoot}
      >
        <BaseNumberField.Group className={styles.NumberGroup}>
          <BaseNumberField.Decrement className={styles.Stepper} aria-label={`Decrease ${stepName}`}>
            <Minus className={styles.StepperIcon} aria-hidden="true" />
          </BaseNumberField.Decrement>
          <span className={styles.NumberBox}>
            <BaseNumberField.Input
              className={cx(styles.Control, styles.NumberInput, suffix && styles.withSuffix)}
              onBlur={onBlur}
              onKeyDown={onKeyDown}
            />
            {suffix && (
              <span className={styles.Suffix} aria-hidden="true">
                {suffix}
              </span>
            )}
          </span>
          <BaseNumberField.Increment className={styles.Stepper} aria-label={`Increase ${stepName}`}>
            <Plus className={styles.StepperIcon} aria-hidden="true" />
          </BaseNumberField.Increment>
        </BaseNumberField.Group>
      </BaseNumberField.Root>
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}
