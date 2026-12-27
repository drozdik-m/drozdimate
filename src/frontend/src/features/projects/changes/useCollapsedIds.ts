import { useCallback, useState } from 'react';

function read(storageKey: string): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    // Storage may be blocked or hold something else; everything is expanded then
    return new Set();
  }
}

function write(storageKey: string, ids: ReadonlySet<string>) {
  try {
    if (ids.size > 0) {
      window.localStorage.setItem(storageKey, JSON.stringify([...ids]));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // Only the memory across reloads is lost
  }
}

/** The collapsible lists, by the names their storage keys have */
type CollapsibleList = 'work-items' | 'boundaries';

/** Which parts of a project's list are collapsed on this device. Everything is expanded until collapsed (005 FR-010) */
export function useCollapsedIds(list: CollapsibleList, projectId: string) {
  const storageKey = `drozdimate.collapsed-${list}.${projectId}`;
  const [collapsedIds, setCollapsedIds] = useState(() => read(storageKey));

  const change = useCallback(
    (update: (ids: Set<string>) => void) =>
      setCollapsedIds((current) => {
        const next = new Set(current);
        update(next);
        if (next.size === current.size && [...next].every((id) => current.has(id))) {
          return current;
        }
        write(storageKey, next);
        return next;
      }),
    [storageKey],
  );

  const toggle = useCallback((id: string) => change((ids) => void (ids.delete(id) || ids.add(id))), [change]);
  const expand = useCallback((idsToExpand: Iterable<string>) => change((ids) => [...idsToExpand].forEach((id) => ids.delete(id))), [change]);

  return { collapsedIds, toggle, expand };
}
