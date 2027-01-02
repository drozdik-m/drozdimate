import type { z } from 'zod';
import { InlineInput } from '@/components/ui/InlineEdit';
import { formatNumber } from '@/lib/numbers';
import { useNewRowInput } from '../hooks/useNewRowInput';
import { checkPasted, textsOfLines, type TextListLimits } from '../textList/pastedLines';
import styles from './NewTextRow.module.scss';

/** What the page passes to the input of any list */
export interface NewTextRowHandlers {
  /** Stores valid texts: one typed, or several pasted. After Enter and a paste the input stays, empty. `tooLong` were pasted and cannot be stored */
  onAdd: (texts: readonly string[], tooLong: readonly string[]) => void;
  /** Enter, Escape or leaving without a text, or leaving after storing one. `byKeyboard` tells that focus needs a new place */
  onClose: (byKeyboard: boolean) => void;
  /** The typed text, `undefined` while empty */
  onDraftChange?: (text: string | undefined) => void;
}

export interface NewTextRowProps extends NewTextRowHandlers {
  label: string;
  placeholder: string;
  /** Checks one text and gives it back as it is stored */
  schema: z.ZodType<string, string>;
  /** Lets a pasted list add one entry per line. Without it, pasted lines become one text */
  pasting?: {
    /** All entries of the list within a sentence, such as "boundaries" */
    plural: string;
    limits: TextListLimits;
    /** The entries the project has, in all groups */
    count: number;
  };
}

/** The input for new entries at the end of a list or group. A pasted list can add one entry per line (010 FR-020) */
export function NewTextRow({ label, placeholder, schema, pasting, onAdd, ...handlers }: NewTextRowProps) {
  const { rowRef, change, setError, inputProps } = useNewRowInput({
    ...handlers,
    schema,
    onAdd: (text) => onAdd([text], []),
  });

  const pasteInto = ({ plural, limits, count }: NonNullable<typeof pasting>, lines: string[]) => {
    const texts = textsOfLines(lines);
    if (texts.length <= 1) {
      change(texts[0] ?? '');
      return;
    }
    const checked = checkPasted(texts, count, limits);
    if (checked.fits) {
      setError(undefined);
      onAdd(checked.texts, checked.tooLong);
    } else {
      setError(`A project can have at most ${formatNumber(limits.maxCount)} ${plural}.${checked.left > 0 ? ` You can still add ${formatNumber(checked.left)}.` : ''}`);
    }
  };

  return (
    <div ref={rowRef} className={styles.Row}>
      <InlineInput {...inputProps} label={label} placeholder={placeholder} wrap onPasteLines={pasting && ((lines) => pasteInto(pasting, lines))} />
    </div>
  );
}
