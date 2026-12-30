import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { cx } from '@/lib/cx';
import styles from './SegmentedControl.module.scss';

export interface SegmentedControlOption<Value extends string> {
  value: Value;
  /** Short, such as "MH" */
  label: string;
  /** What a short label stands for, such as "man-hours". Read by screen readers after the label */
  description?: string;
}

export interface SegmentedControlProps<Value extends string> {
  /** Names the group for screen readers */
  label: string;
  /** Two or three choices */
  options: readonly SegmentedControlOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
  disabled?: boolean;
  /** Layout only, such as margin */
  className?: string;
}

/** One choice out of a few that takes effect at once, such as a unit. In a form, use `RadioGroupField`. The arrow keys change the choice */
export function SegmentedControl<Value extends string>({ label, options, value, onValueChange, disabled, className }: SegmentedControlProps<Value>) {
  return (
    <RadioGroup<Value> aria-label={label} value={value} onValueChange={(next) => onValueChange(next)} disabled={disabled} className={cx(styles.Root, className)}>
      {options.map((option) => (
        <Radio.Root key={option.value} value={option.value} className={styles.Option}>
          {option.label}
          {option.description && <span className={styles.SrOnly}> ({option.description})</span>}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
