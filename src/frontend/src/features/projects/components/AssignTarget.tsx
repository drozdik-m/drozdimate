import { useId } from 'react';
import styles from './AssignTarget.module.scss';

/** The id of the words that start the name of every target. The `AssignBar` renders them, so picking another module does not render a thousand rows */
export const assignWordsId = 'assign-words';

export interface AssignTargetProps {
  /** The name of the entry */
  entry: string;
  onPress: () => void;
}

/** While several entries are being assigned, this button covers a row: one press gives the entry the picked module (018 FR-022) */
export function AssignTarget({ entry, onPress }: AssignTargetProps) {
  const entryId = useId();

  return (
    // The `AssignArea` leads the keyboard to one of them, and the arrow keys from row to row
    <button type="button" tabIndex={-1} className={styles.Root} data-assign-target="" aria-labelledby={`${assignWordsId} ${entryId}`} onClick={onPress}>
      <span id={entryId} className={styles.SrOnly}>
        {entry}
      </span>
    </button>
  );
}
