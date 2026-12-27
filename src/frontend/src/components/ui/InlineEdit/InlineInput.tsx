import { useId, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cx } from '@/lib/cx';
import { joinLines, splitLines } from '@/lib/lines';
import styles from './InlineEdit.module.scss';

export interface InlineInputProps {
  /** The accessible name; there is no visible label */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  onEnter: () => void;
  onEscape: () => void;
  onFocus?: () => void;
  /** Focus moved away */
  onLeave?: () => void;
  /** Why the text cannot be stored, shown below the input */
  error?: string;
  /** Marks the text as one that cannot be stored when the reason stands elsewhere */
  invalid?: boolean;
  /** The id of an element that shows the reason elsewhere */
  describedBy?: string;
  placeholder?: string;
  /** The keyboard a touch screen offers, such as `decimal` for numbers */
  inputMode?: 'text' | 'decimal';
  /** Takes focus and selects the text when it appears. `unlessElsewhere` continues typing at the end, and only when nothing else has the focus */
  focusOnMount?: boolean | 'unlessElsewhere';
  /** Breaks a long text into lines instead of scrolling it sideways. The text still has no line breaks of its own */
  wrap?: boolean;
  /** At least two lines that are not empty were pasted into the empty input. Without it, line breaks in pasted text become spaces */
  onPasteLines?: (lines: string[]) => void;
  className?: string;
}

/** A text input without a visible frame of its own size: it takes the place of the text it edits */
export function InlineInput({
  label,
  value,
  onValueChange,
  onEnter,
  onEscape,
  onFocus,
  onLeave,
  error,
  invalid = false,
  describedBy,
  placeholder,
  inputMode,
  focusOnMount = false,
  wrap = false,
  onPasteLines,
  className,
}: InlineInputProps) {
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const errorId = useId();

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (focusOnMount === 'unlessElsewhere') {
      if (document.activeElement === document.body) {
        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
      }
    } else if (focusOnMount) {
      input?.focus();
      input?.select();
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
  const handlePaste = (event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const text = event.clipboardData.getData('text');
    if (!/[\r\n]/.test(text)) {
      return;
    }
    event.preventDefault();
    const input = event.currentTarget;
    const lines = splitLines(text);
    const filled = lines.filter((line) => line.trim() !== '');
    if (onPasteLines && input.value === '' && filled.length > 1) {
      onPasteLines(lines);
      return;
    }
    const oneLine = onPasteLines && filled.length === 1 ? filled[0].trim() : text.replace(/\r\n|[\r\n]/g, ' ');
    input.setRangeText(oneLine, input.selectionStart ?? 0, input.selectionEnd ?? input.value.length, 'end');
    onValueChange(input.value);
  };

  const shared = {
    ref: inputRef,
    autoComplete: 'off',
    'aria-label': label,
    'aria-invalid': error || invalid ? true : undefined,
    'aria-describedby': error ? errorId : describedBy,
    placeholder,
    value,
    onKeyDown: handleKeyDown,
    onPaste: handlePaste,
    onFocus,
    onBlur: onLeave,
  } as const;

  return (
    <span className={cx(styles.Field, className)}>
      {wrap ? (
        <span className={styles.Wrapping}>
          {/* Gives the box the height of its text. The zero-width space keeps an empty one as high as a line */}
          <span className={styles.Copy} aria-hidden="true">
            {value || placeholder || '\u200b'}
          </span>
          {/* Dropped or dictated text may bring line breaks */}
          <textarea {...shared} rows={1} className={cx(styles.Input, styles.wrap)} onChange={(event) => onValueChange(joinLines(event.target.value))} />
        </span>
      ) : (
        <input {...shared} type="text" inputMode={inputMode} className={styles.Input} onChange={(event) => onValueChange(event.target.value)} />
      )}
      {error && (
        <span id={errorId} role="alert" className={styles.Error}>
          {error}
        </span>
      )}
    </span>
  );
}
