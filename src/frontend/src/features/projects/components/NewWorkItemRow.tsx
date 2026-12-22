import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { InlineInput } from '@/components/ui/InlineEdit';
import { workItemNameSchema } from '../schemas';
import styles from './NewWorkItemRow.module.scss';

export interface NewWorkItemRowProps {
  /** The level the item gets, counted from 1 */
  level: number;
  /** Where it goes, for the input's name, such as "Analysis" */
  placeName: string;
  /** Stores a valid name. After Enter the input stays, empty, for the next item */
  onAdd: (name: string) => void;
  /** Enter, Escape or leaving without a name, or leaving after storing one. `byKeyboard` tells that focus needs a new place */
  onClose: (byKeyboard: boolean) => void;
  /** The typed text, `undefined` while empty */
  onDraftChange?: (text: string | undefined) => void;
}

/** The input for new items, where the next one will be. Enter stores the name and continues, so a list is typed without the mouse */
export function NewWorkItemRow({ level, placeName, onAdd, onClose, onDraftChange }: NewWorkItemRowProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const closed = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);

  // The row moves down with every added item
  useEffect(() => {
    // jsdom has no layout and no such method
    void rowRef.current?.scrollIntoView?.({ block: 'nearest' });
  });

  const messageFor = (value: string) => workItemNameSchema.safeParse(value).error?.issues[0]?.message;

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
    const name = workItemNameSchema.safeParse(text);
    if (!name.success) {
      setError(name.error.issues[0]?.message);
      return false;
    }
    change('');
    onAdd(name.data);
    return true;
  };

  const isEmpty = text.trim() === '';

  return (
    <div ref={rowRef} className={styles.Row} style={{ '--work-item-level': level } as CSSProperties}>
      <InlineInput
        label={`New work item in ${placeName}`}
        placeholder="Name of the work item"
        value={text}
        onValueChange={change}
        onEnter={() => (isEmpty ? close(true) : store())}
        onEscape={() => close(true)}
        onLeave={() => {
          if (!closed.current && (isEmpty || store())) {
            close(false);
          }
        }}
        error={error}
        focusOnMount
      />
    </div>
  );
}
