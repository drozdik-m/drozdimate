import type { CSSProperties } from 'react';
import { InlineInput } from '@/components/ui/InlineEdit';
import { useNewRowInput } from '../hooks/useNewRowInput';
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

/** The input for new items, where the next one will be */
export function NewWorkItemRow({ level, placeName, ...handlers }: NewWorkItemRowProps) {
  const { rowRef, inputProps } = useNewRowInput({ schema: workItemNameSchema, ...handlers });

  return (
    <div ref={rowRef} className={styles.Row} style={{ '--work-item-level': level } as CSSProperties}>
      <InlineInput {...inputProps} label={`New work item in ${placeName}`} placeholder="Name of the work item" />
    </div>
  );
}
