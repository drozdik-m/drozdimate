import { useEffect, useRef, useState } from 'react';
import type { z } from 'zod';

interface NewRowOptions {
  /** Checks one text and gives it back as it is stored */
  schema: z.ZodType<string, string>;
  /** Stores a valid text. After Enter the input stays, empty, for the next one */
  onAdd: (text: string) => void;
  /** Enter, Escape or leaving without a text, or leaving after storing one. `byKeyboard` tells that focus needs a new place */
  onClose: (byKeyboard: boolean) => void;
  /** The typed text, `undefined` while empty */
  onDraftChange?: (text: string | undefined) => void;
}

/** How the input for new rows behaves: Enter stores and continues, so a list is typed without the mouse */
export function useNewRowInput({ schema, onAdd, onClose, onDraftChange }: NewRowOptions) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const closed = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);

  // The row moves down with every added one
  useEffect(() => {
    // jsdom has no layout and no such method
    void rowRef.current?.scrollIntoView?.({ block: 'nearest' });
  });

  const messageFor = (value: string) => schema.safeParse(value).error?.issues[0]?.message;

  const change = (value: string) => {
    setText(value);
    setError((current) => current && messageFor(value));
    onDraftChange?.(value.trim() === '' ? undefined : value);
  };

  const close = (byKeyboard: boolean) => {
    if (!closed.current) {
      closed.current = true;
      onDraftChange?.(undefined);
      onClose(byKeyboard);
    }
  };

  /** Whether the input is empty again */
  const store = () => {
    const parsed = schema.safeParse(text);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return false;
    }
    change('');
    onAdd(parsed.data);
    return true;
  };

  const isEmpty = text.trim() === '';

  return {
    rowRef,
    /** Replaces the text from outside of the keyboard, such as from pasted lines */
    change,
    setError,
    /** For the `InlineInput` */
    inputProps: {
      value: text,
      onValueChange: change,
      onEnter: () => (isEmpty ? close(true) : store()),
      onEscape: () => close(true),
      onLeave: () => {
        if (!closed.current && (isEmpty || store())) {
          close(false);
        }
      },
      error,
      focusOnMount: true,
    },
  };
}
