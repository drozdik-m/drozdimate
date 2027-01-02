import { X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { IconButton } from '@/components/ui/Button';
import { cx } from '@/lib/cx';
import { useTypedText, type TypedTextHandle } from '../hooks/useTypedText';
import type { workItemDescriptionFormSchema } from '../schemas';
import styles from './DescriptionEditor.module.scss';

export interface DescriptionEditorProps {
  /** What the description belongs to, for the names of the controls */
  name: string;
  /** Names the text box */
  label?: string;
  /** What to write, below the text box */
  hint?: string;
  description: string;
  version: string;
  schema: typeof workItemDescriptionFormSchema;
  maxLength: number;
  /** Names the button that closes it, when it holds more than the description */
  closeLabel?: string;
  /** Stores the text; `version` is the one the person saw */
  onStore: (text: string, version: string) => void;
  /** Closes the editor. Left out where a panel around it does that, through `ref` */
  onClose?: () => void;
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
  ref?: Ref<TypedTextHandle>;
}

/**
 * A description, unfolded below its row. Leaving the editor stores the text; closing it by any means does too.
 * It stays open while the text is too long or could not be stored (005 FR-018).
 */
export function DescriptionEditor({
  name,
  label = 'Description',
  hint,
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
  ref,
}: DescriptionEditorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { form, listeners, store } = useTypedText({
    text: description,
    version,
    schema: schema.shape.description,
    onStore,
    onDraftChange,
    resume,
    ref,
  });

  useEffect(() => {
    if (resume ? document.activeElement === document.body : focusOnMount) {
      const box = rootRef.current?.querySelector('textarea');
      box?.focus();
      box?.setSelectionRange(box.value.length, box.value.length);
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = async () => {
    if (await store()) {
      onClose?.();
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
        if (onClose && isInside && event.key === 'Escape' && !event.nativeEvent.isComposing) {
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
      <form.AppField name="text" listeners={listeners}>
        {(field) => (
          <field.TextAreaField
            label={label}
            labelContext={name}
            description={hint}
            rows={3}
            maxLength={maxLength}
            className={styles.Field}
          />
        )}
      </form.AppField>
      {onClose && <IconButton label={closeLabel} icon={<X />} size="sm" variant="ghost" onClick={() => void close()} />}
      {children}
    </div>
  );
}
