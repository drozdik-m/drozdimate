import { InlineInput } from '@/components/ui/InlineEdit';
import type { BoundaryType } from '../api';
import { textsOf } from '../boundaries/boundaryTypes';
import { checkPasted, textsOfLines } from '../boundaries/pastedLines';
import { useNewRowInput } from '../hooks/useNewRowInput';
import { maxBoundaries } from '../limits';
import { boundaryTextSchema } from '../schemas';
import styles from './NewBoundaryRow.module.scss';

export interface NewBoundaryRowProps {
  type: BoundaryType;
  /** The boundaries the project has in all groups */
  count: number;
  /** Stores valid texts: one typed, or several pasted. After Enter and a paste the input stays, empty. `tooLong` were pasted and cannot be stored */
  onAdd: (texts: readonly string[], tooLong: readonly string[]) => void;
  /** Enter, Escape or leaving without a text, or leaving after storing one. `byKeyboard` tells that focus needs a new place */
  onClose: (byKeyboard: boolean) => void;
  /** The typed text, `undefined` while empty */
  onDraftChange?: (text: string | undefined) => void;
}

/** The input for new boundaries at the end of a group. A pasted list adds one boundary per line (FR-020) */
export function NewBoundaryRow({ type, count, onAdd, ...handlers }: NewBoundaryRowProps) {
  const { noun } = textsOf(type);
  const { rowRef, change, setError, inputProps } = useNewRowInput({
    ...handlers,
    schema: boundaryTextSchema,
    onAdd: (text) => onAdd([text], []),
  });

  const paste = (lines: string[]) => {
    const texts = textsOfLines(lines);
    if (texts.length <= 1) {
      change(texts[0] ?? '');
      return;
    }
    const checked = checkPasted(texts, count);
    if (checked.fits) {
      setError(undefined);
      onAdd(checked.texts, checked.tooLong);
    } else {
      setError(`A project can have at most ${maxBoundaries} boundaries.${checked.left > 0 ? ` You can still add ${checked.left}.` : ''}`);
    }
  };

  return (
    <div ref={rowRef} className={styles.Row}>
      <InlineInput {...inputProps} label={`New ${noun}`} placeholder={`Text of the ${noun}`} wrap onPasteLines={paste} />
    </div>
  );
}
