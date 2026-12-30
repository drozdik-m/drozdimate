import type { Field as BaseField } from '@base-ui/react/field';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { formatNumber, plainNumber } from '@/lib/numbers';
import { Field } from './Field';
import styles from './Field.module.scss';

/** From this share of the limit on, the counter is highlighted and screen readers are told once */
const nearLimitShare = 0.9;


export interface TextAreaFieldProps extends Omit<BaseField.Control.Props, 'className' | 'size' | 'value' | 'render'> {
  label: string;
  /** Read only by screen readers after the label, such as the row the field belongs to */
  labelContext?: string;
  value: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  /** Shows a counter against this limit; typing past it is allowed so pasted text is never cut */
  maxLength?: number;
  /** The lines the box shows before it grows; 20 unless set */
  rows?: number;
  /** Grows with its text without a limit, so a long text scrolls the page and not the box */
  unlimitedHeight?: boolean;
  /** A monospaced font, for text with structure such as Markdown */
  monospace?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** Goes on Field.Root */
  className?: string;
}

/**
 * Label, a multi-line text box, an optional description, a length counter and an error.
 * The box grows with its content up to most of the screen height, then scrolls; it can also be resized. See `unlimitedHeight` for long texts.
 */
export function TextAreaField({
  label,
  labelContext,
  value,
  description,
  error,
  maxLength,
  rows,
  unlimitedHeight = false,
  monospace = false,
  required,
  disabled,
  className,
  ...props
}: TextAreaFieldProps) {
  const count = value.length;
  const over = maxLength !== undefined && count > maxLength;
  const near = maxLength !== undefined && !over && count >= maxLength * nearLimitShare;

  // Changes only when the state changes, so screen readers hear it once, not on every key
  const announcement = over ? 'The text is over the length limit.' : near ? 'The text is close to the length limit.' : '';

  return (
    <Field.Root className={className} invalid={Boolean(error) || over} disabled={disabled}>
      <Field.Label required={required}>
        {label}
        {labelContext && <span className={styles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      <Field.Control
        {...props}
        value={value}
        required={required}
        className={cx(styles.TextArea, unlimitedHeight && styles.unlimitedHeight, monospace && styles.monospace)}
        // The starting height in lines; a custom property, so the stylesheet keeps the rest of the sizing
        style={rows === undefined ? undefined : ({ '--field-height': `calc(${plainNumber(rows)}lh + 2 * var(--space-2))` } as CSSProperties)}
        render={<textarea />}
      />
      {description && <Field.Description>{description}</Field.Description>}
      {/* A description too, so Base UI links it to the box next to the other messages */}
      {maxLength !== undefined && (
        <Field.Description className={cx(styles.Counter, near && styles.near, over && styles.over)}>
          {formatNumber(count)} / {formatNumber(maxLength)} characters
          {over && <> ({formatNumber(count - maxLength)} over the limit)</>}
        </Field.Description>
      )}
      <span className={styles.SrOnly} aria-live="polite">
        {announcement}
      </span>
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}
