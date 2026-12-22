import { useId, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cx } from '@/lib/cx';
import styles from './InlineEdit.module.scss';

export interface InlineInputProps {
  /** The accessible name; there is no visible label */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  onEnter: () => void;
  onEscape: () => void;
  /** Focus moved away */
  onLeave: () => void;
  /** Why the text cannot be stored */
  error?: string;
  placeholder?: string;
  /** Takes focus and selects the text when it appears */
  focusOnMount?: boolean;
  className?: string;
}

/** A text input without a visible frame of its own size: it takes the place of the text it edits */
export function InlineInput({
  label,
  value,
  onValueChange,
  onEnter,
  onEscape,
  onLeave,
  error,
  placeholder,
  focusOnMount = false,
  className,
}: InlineInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  useLayoutEffect(() => {
    if (focusOnMount) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleKeyDown = (event: KeyboardEvent) => {
    // Enter and Escape also confirm and cancel the suggestions of an input method
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      onEnter();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    }
  };

  // Browsers drop line breaks, which would glue words together
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text');
    if (!/[\r\n]/.test(text)) {
      return;
    }
    event.preventDefault();
    const input = event.currentTarget;
    input.setRangeText(text.replace(/\r\n|[\r\n]/g, ' '), input.selectionStart ?? 0, input.selectionEnd ?? input.value.length, 'end');
    onValueChange(input.value);
  };

  return (
    <span className={cx(styles.Field, className)}>
      <input
        ref={inputRef}
        type="text"
        autoComplete="off"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        placeholder={placeholder}
        className={styles.Input}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={onLeave}
      />
      {error && (
        <span id={errorId} role="alert" className={styles.Error}>
          {error}
        </span>
      )}
    </span>
  );
}
