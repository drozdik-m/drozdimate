import { Select } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/lib/cx';
import { Field } from './Field';
import fieldStyles from './Field.module.scss';
import styles from './SelectField.module.scss';

export interface SelectOption<Value extends string | number> {
  /** `null` for a choice such as "No source" */
  value: Value | null;
  label: string;
  /** A short state beside the label, such as "Outdated" */
  mark?: string;
  /** Small signs at the end of the line, such as colors. They must not be the only place that says something */
  signs?: ReactNode;
  /** What choosing it means, as a second line in the open list only */
  explanation?: string;
}

export interface SelectFieldProps<Value extends string | number> {
  label: string;
  /** Read after the label by screen readers only, such as the name of the edited row */
  labelContext?: string;
  options: readonly SelectOption<Value>[];
  /** The chosen one. Without an option for `null`, `null` shows the placeholder */
  value: Value | null;
  onValueChange: (value: Value | null) => void;
  placeholder?: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  onBlur?: () => void;
  /** Goes on Field.Root */
  className?: string;
}

/** Label and one choice out of a list that opens on demand. Arrow keys and typing find an option, as in a native select */
export function SelectField<Value extends string | number>({
  label,
  labelContext,
  options,
  value,
  onValueChange,
  placeholder = 'Choose…',
  description,
  error,
  required,
  disabled,
  name,
  onBlur,
  className,
}: SelectFieldProps<Value>) {
  const chosen = options.find((option) => option.value === value);

  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      {/* The control is a button, which a native label would press */}
      <Field.Label required={required} nativeLabel={false} render={<div />}>
        {label}
        {labelContext && <span className={fieldStyles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      {/* Not modal: the page still scrolls, and a click outside only closes the list */}
      <Select.Root<Value | null>
        items={options}
        value={value}
        onValueChange={(chosenValue) => onValueChange(chosenValue)}
        name={name}
        required={required}
        modal={false}
      >
        <Select.Trigger className={cx(fieldStyles.Control, styles.Trigger)} onBlur={onBlur}>
          <Select.Value className={styles.Value}>
            {() => (chosen ? <OptionText option={chosen} /> : <span className={styles.Placeholder}>{placeholder}</span>)}
          </Select.Value>
          {chosen?.signs && <span className={styles.Signs}>{chosen.signs}</span>}
          <Select.Icon className={styles.Icon}>
            <ChevronDown aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false} align="start" sideOffset={4} collisionPadding={8} className={styles.Positioner}>
            <Select.Popup className={styles.Popup}>
              <Select.List className={styles.List}>
                {options.map((option) => (
                  <Select.Item key={option.value ?? ''} value={option.value} label={option.label} className={styles.Item}>
                    <span className={styles.Check}>
                      <Select.ItemIndicator>
                        <Check aria-hidden="true" />
                      </Select.ItemIndicator>
                    </span>
                    <span className={styles.ItemText}>
                      <Select.ItemText>
                        <OptionText option={option} />
                      </Select.ItemText>
                      {option.explanation && <span className={styles.Explanation}> {option.explanation}</span>}
                    </span>
                    {option.signs && <span className={styles.Signs}>{option.signs}</span>}
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}

function OptionText({ option: { label, mark } }: { option: Pick<SelectOption<string>, 'label' | 'mark'> }) {
  return (
    <>
      {label}
      {mark && (
        <>
          {' '}
          <Badge tone="muted">{mark}</Badge>
        </>
      )}
    </>
  );
}
