import { useEffect, useRef, useState } from 'react';
import { Tooltip } from '@/components/ui/Tooltip';
import { cx } from '@/lib/cx';
import styles from './InlineEdit.module.scss';
import { InlineInput } from './InlineInput';

export interface InlineEditProps {
  value: string;
  /** The accessible name of the input, such as "Name of Login" */
  label: string;
  /** Called with the new value, only when it is valid and differs from the current one */
  onCommit: (value: string) => void;
  /** What is stored for a typed text; surrounding spaces are cut unless set */
  normalize?: (text: string) => string;
  /** Why a normalized text cannot be stored. The input stays open with the message */
  validate?: (text: string) => string | undefined;
  /** An empty text was confirmed, so the old value returned. Without it, an empty text goes through `validate` */
  onEmpty?: () => void;
  /** The typed text while it differs from the value, `undefined` once it is stored or dropped */
  onDraftChange?: (text: string | undefined) => void;
  /** Opens the input from outside; leave it out to let the component decide */
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  /** Marks the shown value as not stored */
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}

const trim = (text: string) => text.trim();

/**
 * A text that turns into an input in the same place on click or Enter. Enter and leaving the input store it, Escape restores the old text.
 * A cut-off text shows in full on hover and focus.
 *
 * Set the font on a parent. `--inline-edit-height` is the height of both states.
 */
export function InlineEdit({ value, label, editing, onEditingChange, invalid = false, disabled = false, className, ...input }: InlineEditProps) {
  const [ownEditing, setOwnEditing] = useState(false);
  const isEditing = (editing ?? ownEditing) && !disabled;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const takeFocusBack = useRef(false);

  const setEditing = (next: boolean) => {
    setOwnEditing(next);
    onEditingChange?.(next);
  };

  // After Enter or Escape, the keyboard continues from the text
  useEffect(() => {
    if (!isEditing && takeFocusBack.current) {
      takeFocusBack.current = false;
      buttonRef.current?.focus();
    }
  }, [isEditing]);

  if (isEditing) {
    return (
      <Editor
        {...input}
        value={value}
        label={label}
        className={className}
        onClose={(byKeyboard) => {
          takeFocusBack.current = byKeyboard;
          setEditing(false);
        }}
      />
    );
  }

  return (
    <Tooltip
      content={value}
      describe={false}
      when={() => {
        const button = buttonRef.current;
        return button !== null && button.scrollWidth > button.clientWidth;
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Edit ${value}`}
        disabled={disabled}
        data-invalid={invalid || undefined}
        className={cx(styles.Text, className)}
        onClick={() => setEditing(true)}
      >
        {value}
      </button>
    </Tooltip>
  );
}

interface EditorProps extends Pick<InlineEditProps, 'value' | 'label' | 'onCommit' | 'normalize' | 'validate' | 'onEmpty' | 'onDraftChange' | 'className'> {
  onClose: (byKeyboard: boolean) => void;
}

/** Mounted while editing, so a new value from outside never replaces the typed text */
function Editor({ value, label, onCommit, normalize = trim, validate, onEmpty, onDraftChange, onClose, className }: EditorProps) {
  const [startValue] = useState(value);
  const [text, setText] = useState(value);
  const [error, setError] = useState<string>();
  const closed = useRef(false);

  const change = (next: string) => {
    setText(next);
    // An error goes as soon as the text is fine again
    setError((current) => current && validate?.(normalize(next)));
    onDraftChange?.(next === startValue ? undefined : next);
  };

  const close = (byKeyboard: boolean) => {
    closed.current = true;
    onDraftChange?.(undefined);
    onClose(byKeyboard);
  };

  const commit = (byKeyboard: boolean) => {
    // Removing the focused input can report a blur after Enter or Escape
    if (closed.current) {
      return;
    }
    const next = normalize(text);
    if (next === '' && onEmpty) {
      onEmpty();
    } else if (next !== startValue) {
      const problem = validate?.(next);
      if (problem) {
        setError(problem);
        return;
      }
      onCommit(next);
    }
    close(byKeyboard);
  };

  return (
    <InlineInput
      label={label}
      value={text}
      onValueChange={change}
      onEnter={() => commit(true)}
      onEscape={() => close(true)}
      onLeave={() => commit(false)}
      error={error}
      focusOnMount
      className={className}
    />
  );
}
