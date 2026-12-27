import { useEffect, useState, type RefObject } from 'react';

/** The handles of the rows in `list`, in the order shown */
export const handlesIn = (list: HTMLElement | null): HTMLElement[] =>
  Array.from(list?.querySelectorAll<HTMLElement>('li button[aria-label^="Move "]') ?? []);

/**
 * A moved row's element may be re-inserted, which drops focus. This gives it back to the handle that moved.
 * `rowKeys` are the keys of the rows shown, joined by line breaks. Call the returned function with the key of the row that moves.
 */
export function useRestoreHandleFocus(listRef: RefObject<HTMLElement | null>, rowKeys: string): (movedKey: string) => void {
  const [movedKey, setMovedKey] = useState<string>();

  useEffect(() => {
    if (movedKey === undefined) {
      return;
    }
    setMovedKey(undefined);
    const focusLost = document.activeElement === null || document.activeElement === document.body;
    const index = rowKeys.split('\n').indexOf(movedKey);
    if (focusLost && index >= 0) {
      handlesIn(listRef.current)[index]?.focus();
    }
  }, [movedKey, rowKeys, listRef]);

  return setMovedKey;
}
