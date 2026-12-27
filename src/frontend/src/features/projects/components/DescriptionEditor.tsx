import { X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/Button';
import { cx } from '@/lib/cx';
import { useAppForm } from '@/lib/forms';
import type { workItemDescriptionFormSchema } from '../schemas';
import styles from './DescriptionEditor.module.scss';

export interface DescriptionEditorProps {
  /** What the description belongs to, for the names of the controls */
  name: string;
  description: string;
  version: string;
  schema: typeof workItemDescriptionFormSchema;
  maxLength: number;
  /** Names the button that closes it, when it holds more than the description */
  closeLabel?: string;
  /** Stores the text; `version` is the one the person saw */
  onStore: (text: string, version: string) => void;
  onClose: () => void;
  /** The typed text while it is not stored */
  onDraftChange: (text: string | undefined, version: string) => void;
  /** Off when it opens by itself, as after a failed store, so it does not take focus from other work */
  focusOnMount?: boolean;
  /** What was typed when the editor stood in another place, and the version it is based on. It goes on from there */
  resume?: { text: string; version: string };
  /** How the editor lines up with its row */
  className?: string;
  style?: CSSProperties;
  /** Below the text, such as why it is not stored */
  children?: ReactNode;
}

/**
 * A description, unfolded below its row. Leaving the editor stores the text; closing it by any means does too.
 * It stays open while the text is too long or could not be stored (005 FR-018).
 */
export function DescriptionEditor({
  name,
  description,
  version,
  schema,
  maxLength,
  closeLabel = `Close the description of ${name}`,
  onStore,
  onClose,
  onDraftChange,
  focusOnMount = true,
  resume,
  className,
  style,
  children,
}: DescriptionEditorProps) {
  // The text and version the typed text is based on
  const [seen, setSeen] = useState({ text: description, version: resume?.version ?? version });
  const rootRef = useRef<HTMLDivElement>(null);

  const form = useAppForm({
    defaultValues: { description: seen.text },
    validators: { onChange: schema },
    onSubmit: ({ value }) => {
      if (value.description !== seen.text) {
        onStore(value.description, seen.version);
        setSeen((current) => ({ ...current, text: value.description }));
      }
      onDraftChange(undefined, seen.version);
    },
  });

  // Text from outside, such as the latest version, replaces the text only while nothing newer is typed
  const last = useRef({ description, version });
  useEffect(() => {
    const previous = last.current;
    last.current = { description, version };
    if (previous.description === description && previous.version === version) {
      return;
    }
    if (form.state.values.description === seen.text) {
      setSeen({ text: description, version });
      form.reset({ description });
    }
  }, [description, version, seen.text, form]);

  useEffect(() => {
    if (resume) {
      form.setFieldValue('description', resume.text);
    }
    if (resume ? document.activeElement === document.body : focusOnMount) {
      const box = rootRef.current?.querySelector('textarea');
      box?.focus();
      box?.setSelectionRange(box.value.length, box.value.length);
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Resolves with whether the text is on its way to the server */
  const store = async () => {
    // The person is done typing, so a problem shows now
    form.setFieldMeta('description', (meta) => ({ ...meta, isBlurred: true }));
    await form.handleSubmit();
    return form.state.isValid;
  };

  const close = async () => {
    if (await store()) {
      onClose();
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- it only listens to the controls inside
    <div
      ref={rootRef}
      className={cx(styles.Root, className)}
      style={style}
      onKeyDown={(event: KeyboardEvent) => {
        // An open list of choices is outside of this element and closes itself
        const isInside = event.target instanceof Node && event.currentTarget.contains(event.target);
        if (isInside && event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation();
          void close();
        }
      }}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          void store();
        }
      }}
    >
      <form.AppField
        name="description"
        listeners={{ onChange: ({ value }) => onDraftChange(value === seen.text ? undefined : value, seen.version) }}
      >
        {(field) => (
          <field.TextAreaField
            label="Description"
            labelContext={name}
            rows={3}
            maxLength={maxLength}
            className={styles.Field}
          />
        )}
      </form.AppField>
      <IconButton label={closeLabel} icon={<X />} size="sm" variant="ghost" onClick={() => void close()} />
      {children}
    </div>
  );
}
