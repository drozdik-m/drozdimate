import { useCallback, useState } from 'react';

const storageKey = (projectId: string) => `drozdimate.collapsed-work-items.${projectId}`;

function read(projectId: string): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey(projectId)) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    // Storage may be blocked or hold something else; everything is expanded then
    return new Set();
  }
}

function write(projectId: string, ids: ReadonlySet<string>) {
  try {
    if (ids.size > 0) {
      window.localStorage.setItem(storageKey(projectId), JSON.stringify([...ids]));
    } else {
      window.localStorage.removeItem(storageKey(projectId));
    }
  } catch {
    // Only the memory across reloads is lost
  }
}

/** Which areas and branches of a project are collapsed on this device. Everything is expanded until collapsed (FR-010) */
export function useCollapsedWorkItems(projectId: string) {
  const [collapsedIds, setCollapsedIds] = useState(() => read(projectId));

  const change = useCallback(
    (update: (ids: Set<string>) => void) =>
      setCollapsedIds((current) => {
        const next = new Set(current);
        update(next);
        if (next.size === current.size && [...next].every((id) => current.has(id))) {
          return current;
        }
        write(projectId, next);
        return next;
      }),
    [projectId],
  );

  const toggle = useCallback((id: string) => change((ids) => void (ids.delete(id) || ids.add(id))), [change]);
  const expand = useCallback((idsToExpand: Iterable<string>) => change((ids) => [...idsToExpand].forEach((id) => ids.delete(id))), [change]);

  return { collapsedIds, toggle, expand };
}
