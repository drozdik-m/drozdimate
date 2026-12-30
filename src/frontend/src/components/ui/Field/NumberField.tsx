import { Button as BaseButton } from '@base-ui/react/button';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type FocusEventHandler, type KeyboardEvent, type KeyboardEventHandler, type PointerEvent, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { plainNumber, wholeNumberOf } from '@/lib/numbers';
import { Field } from './Field';
import styles from './Field.module.scss';

export interface NumberFieldProps {
  label: string;
  /** Read only by screen readers after the label and on the step buttons, such as the row the field belongs to */
  labelContext?: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  name?: string;
  /** The text as typed. The form reads it and says what is wrong */
  value: string;
  onValueChange: (text: string) => void;
  /** Where the steps end. A typed number outside of it stays, for the form to refuse */
  min?: number;
  max?: number;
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
 * Label, an input for a whole number with buttons to step down and up, an optional unit, description and error.
 * It holds the text as typed and changes it only by a step, so the form can refuse a text instead of the field reading it as another number.
 * The up and down keys step by `step` (1 unless set), with Shift by ten steps. Home and End go to `min` and `max`.
 */
export function NumberField({
  label,
  labelContext,
  description,
  error,
  name,
  value,
  onValueChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  suffix,
  required,
  disabled = false,
  onBlur,
  onKeyDown,
  className,
}: NumberFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const stepName = labelContext ? `${label} of ${labelContext}` : label;
  // Nothing to step from in "2,5" or "1,000", so no step turns them into another number
  const current = wholeNumberOf(value);

  const stepBy = (amount: number) => {
    const next = current === undefined ? undefined : Math.min(Math.max(current + amount, min), max);
    if (next !== undefined && next !== current) {
      onValueChange(plainNumber(next));
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const isStep = event.key === 'ArrowUp' || event.key === 'ArrowDown';
    const bound = event.key === 'Home' ? min : event.key === 'End' ? max : Infinity;
    if (isStep) {
      stepBy((event.key === 'ArrowUp' ? step : -step) * (event.shiftKey ? 10 : 1));
    } else if (Number.isFinite(bound)) {
      onValueChange(plainNumber(bound));
    } else {
      return;
    }
    // The caret would move to the start or the end
    event.preventDefault();
  };

  const stepper = { disabled, focusInput: () => inputRef.current?.focus() };

  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      <Field.Label required={required}>
        {label}
        {suffix && <span className={styles.SrOnly}> ({suffix})</span>}
        {labelContext && <span className={styles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      <div role="group" className={styles.NumberGroup}>
        <Stepper {...stepper} label={`Decrease ${stepName}`} atBound={current !== undefined && current <= min} onStep={() => stepBy(-step)}>
          <Minus className={styles.StepperIcon} aria-hidden="true" />
        </Stepper>
        <span className={styles.NumberBox}>
          <Field.Control
            ref={inputRef}
            name={name}
            value={value}
            onValueChange={(text) => onValueChange(text)}
            onBlur={onBlur}
            onKeyDown={handleKeyDown}
            required={required}
            inputMode="numeric"
            autoComplete="off"
            aria-roledescription="Number field"
            className={cx(styles.NumberInput, suffix && styles.withSuffix)}
          />
          {suffix && (
            <span className={styles.Suffix} aria-hidden="true">
              {suffix}
            </span>
          )}
        </span>
        <Stepper {...stepper} label={`Increase ${stepName}`} atBound={current !== undefined && current >= max} onStep={() => stepBy(step)}>
          <Plus className={styles.StepperIcon} aria-hidden="true" />
        </Stepper>
      </div>
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}

/** How long a button is held before it repeats, and the time between two steps, in milliseconds */
const holdDelay = 400;
const holdInterval = 60;

interface StepperProps {
  label: string;
  disabled: boolean;
  /** The number cannot go further this way */
  atBound: boolean;
  onStep: () => void;
  focusInput: () => void;
  children: ReactNode;
}

/** A button that steps once per click, and again and again while it is held */
function Stepper({ label, disabled, atBound, onStep, focusInput, children }: StepperProps) {
  const timer = useRef<number>(undefined);
  const wasHeld = useRef(false);
  // The timer outlives a render, and each step needs the number of the last one
  const latestStep = useRef(onStep);
  useLayoutEffect(() => {
    latestStep.current = onStep;
  });

  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    wasHeld.current = false;
    if (event.button !== 0 || disabled || atBound) {
      return;
    }
    // Not on a touch screen, where the focus would open the keyboard
    if (event.pointerType === 'mouse') {
      focusInput();
    }
    const repeat = () => {
      wasHeld.current = true;
      latestStep.current();
      timer.current = window.setTimeout(repeat, holdInterval);
    };
    stop();
    timer.current = window.setTimeout(repeat, holdDelay);
    window.addEventListener('pointerup', stop, { once: true });
    // A touch that becomes a scroll
    window.addEventListener('pointercancel', stop, { once: true });
  };

  return (
    <BaseButton
      className={styles.Stepper}
      aria-label={label}
      disabled={disabled || atBound}
      focusableWhenDisabled
      // The input has the same steps for the keyboard. Screen readers on touch screens still find the button
      tabIndex={-1}
      onPointerDown={start}
      // Keeps the focus in the input
      onMouseDown={(event) => event.preventDefault()}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        // The click that ends a hold is no step of its own
        if (!wasHeld.current) {
          onStep();
        }
        wasHeld.current = false;
      }}
    >
      {children}
    </BaseButton>
  );
}
