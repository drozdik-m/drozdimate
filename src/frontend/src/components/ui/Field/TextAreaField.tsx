import type { Field as BaseField } from '@base-ui/react/field';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Field } from './Field';
import styles from './Field.module.scss';

/** From this share of the limit on, the counter is highlighted and screen readers are told once */
const nearLimitShare = 0.9;

const formatCount = (count: number) => count.toLocaleString('en');

export interface TextAreaFieldProps extends Omit<BaseField.Control.Props, 'className' | 'size' | 'value' | 'render'> {
  label: string;
  value: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  /** Shows a counter against this limit; typing past it is allowed so pasted text is never cut */
  maxLength?: number;
  /** A monospaced font, for text with structure such as Markdown */
  monospace?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** Goes on Field.Root */
  className?: string;
}

/**
 * Label, a multi-line text box, an optional description, a length counter and an error.
 * The box grows with its content up to most of the screen height, then scrolls; it can also be resized.
 */
export function TextAreaField({
  label,
  value,
  description,
  error,
  maxLength,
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
      <Field.Label required={required}>{label}</Field.Label>
      <Field.Control
        {...props}
        value={value}
        required={required}
        className={cx(styles.TextArea, monospace && styles.monospace)}
        render={<textarea />}
      />
      {description && <Field.Description>{description}</Field.Description>}
      {/* A description too, so Base UI links it to the box next to the other messages */}
      {maxLength !== undefined && (
        <Field.Description className={cx(styles.Counter, near && styles.near, over && styles.over)}>
          {formatCount(count)} / {formatCount(maxLength)} characters
          {over && <> ({formatCount(count - maxLength)} over the limit)</>}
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
