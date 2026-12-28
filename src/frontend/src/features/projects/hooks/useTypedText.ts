import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { z } from 'zod';
import { useAppForm } from '@/lib/forms';

interface TypedTextOptions {
  /** The stored text and its version */
  text: string;
  version: string;
  /** Checks what is typed */
  schema: z.ZodType<unknown, string>;
  /** Stores the text; `version` is the one the person saw */
  onStore: (text: string, version: string) => void;
  /** The typed text while it is not stored */
  onDraftChange: (text: string | undefined, version: string) => void;
  /** What was typed when the input stood in another place, and the version it is based on. It goes on from there */
  resume?: { text: string; version: string };
  /** Lets the panel around the input store it */
  ref?: Ref<TypedTextHandle>;
}

/** An input that is stored when it is left, for the panel around it */
export interface TypedTextHandle {
  /** Resolves with `false` when the text cannot be stored as it is */
  store: () => Promise<boolean>;
}

/**
 * One text that is stored when its input is left, not by a button. It stays as typed while it is wrong or could not be stored (005 FR-018).
 * The input is `form.AppField` with the name `text` and `listeners`.
 */
export function useTypedText({ text, version, schema, onStore, onDraftChange, resume, ref }: TypedTextOptions) {
  // The text and version the typed text is based on
  const [seen, setSeen] = useState({ text, version: resume?.version ?? version });
  const [formSchema] = useState(() => z.object({ text: schema }));

  const form = useAppForm({
    defaultValues: { text: seen.text },
    validators: { onChange: formSchema },
    onSubmit: ({ value }) => {
      if (value.text !== seen.text) {
        onStore(value.text, seen.version);
        setSeen((current) => ({ ...current, text: value.text }));
      }
      onDraftChange(undefined, seen.version);
    },
  });

  // Text from outside, such as the latest version, replaces the text only while nothing newer is typed
  const last = useRef({ text, version });
  useEffect(() => {
    const previous = last.current;
    last.current = { text, version };
    if (previous.text === text && previous.version === version) {
      return;
    }
    if (form.state.values.text === seen.text) {
      setSeen({ text, version });
      form.reset({ text });
    }
  }, [text, version, seen.text, form]);

  useEffect(() => {
    if (resume) {
      form.setFieldValue('text', resume.text);
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Resolves with whether the text is on its way to the server */
  const store = async () => {
    // The person is done typing, so a problem shows now
    form.setFieldMeta('text', (meta) => ({ ...meta, isBlurred: true }));
    await form.handleSubmit();
    return form.state.isValid;
  };

  useImperativeHandle(ref, () => ({ store }));

  /** Goes back to the stored text. Tells whether there was anything to go back from */
  const restore = () => {
    if (form.state.values.text === seen.text) {
      return false;
    }
    form.reset({ text: seen.text });
    onDraftChange(undefined, seen.version);
    return true;
  };

  const listeners = {
    onChange: ({ value }: { value: string }) => onDraftChange(value === seen.text ? undefined : value, seen.version),
  };

  return { form, listeners, store, restore };
}
