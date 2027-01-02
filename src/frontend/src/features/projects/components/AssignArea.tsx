import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { plainNumber } from '@/lib/numbers';
import styles from './AssignArea.module.scss';

export interface AssignAreaProps {
  /** Several entries are being assigned */
  active: boolean;
  /** Escape was pressed */
  onEnd: () => void;
  /** The `AssignBar` while it is active, and the list */
  children: ReactNode;
}

const targetsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>('[data-assign-target]') ?? [])];

/**
 * A list and the bar above it. While several entries are being assigned, the list is one stop for Tab, and the arrow keys move from row to row.
 * In a tree, left and right fold and unfold a branch. Escape ends it from anywhere on the page (018 research R-20).
 */
export function AssignArea({ active, onEnd, children }: AssignAreaProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const latestOnEnd = useRef(onEnd);
  latestOnEnd.current = onEnd;

  // The row that Tab leads to may have been folded away, so this looks after every render
  useLayoutEffect(() => {
    if (active) {
      const targets = targetsIn(rootRef.current);
      if (targets.length > 0 && !targets.some((target) => target.tabIndex === 0)) {
        targets[0].tabIndex = 0;
      }
    }
  });

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const end = (event: globalThis.KeyboardEvent) => {
      // An open list or menu closes itself first
      const isOpenElsewhere = event.target instanceof Element && event.target.closest('[role="listbox"], [role="menu"], [role="dialog"], [aria-expanded="true"][aria-haspopup]');
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && !isOpenElsewhere) {
        latestOnEnd.current();
      }
    };
    document.addEventListener('keydown', end);
    return () => document.removeEventListener('keydown', end);
  }, [active]);

  const move = (event: KeyboardEvent) => {
    const from = event.target;
    if (!active || !(from instanceof HTMLElement) || !from.matches('[data-assign-target]') || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const fold = from.parentElement?.querySelector<HTMLElement>('button[aria-expanded]');
      if (fold?.getAttribute('aria-expanded') === String(event.key === 'ArrowLeft')) {
        event.preventDefault();
        fold.click();
      }
      return;
    }
    const targets = targetsIn(rootRef.current);
    const index = targets.indexOf(from);
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: targets.length - 1 }[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    const target = targets[Math.min(Math.max(next, 0), targets.length - 1)];
    if (target !== from) {
      // Below the bar, not behind it
      const bar = rootRef.current?.querySelector('[role="toolbar"]');
      target.style.scrollMarginBlockStart = `${plainNumber((bar?.getBoundingClientRect().height ?? 0) + 24)}px`;
      target.focus();
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- it only listens to the buttons inside
    <div
      ref={rootRef}
      className={styles.Root}
      data-assigning={active || undefined}
      onKeyDown={move}
      // A row that was pressed is the one the keyboard goes on from
      onFocus={({ target }) => {
        if (active && target.matches('[data-assign-target]')) {
          for (const other of targetsIn(rootRef.current)) {
            other.tabIndex = other === target ? 0 : -1;
          }
        }
      }}
    >
      {children}
    </div>
  );
}
