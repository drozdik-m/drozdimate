import { useLayoutEffect, type RefObject } from 'react';

/**
 * Keeps `data-compact` on a one-line list while its full content is wider than the list.
 * Whether it fits depends on the texts, so no breakpoint can tell.
 * Every measurement happens before the browser paints, so the full form never flashes.
 */
export function useCompactWhenOverflowing(listRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const list = listRef.current;
    // jsdom has no layout to measure
    if (!list || typeof ResizeObserver === 'undefined') {
      return;
    }

    const measure = () => {
      delete list.dataset.compact;
      if (list.scrollWidth > list.clientWidth) {
        list.dataset.compact = '';
      }
    };

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    // A crumb can change its own text, such as after a rename
    const content = new MutationObserver(measure);
    content.observe(list, { childList: true, characterData: true, subtree: true });
    // A web font that arrives late changes the width of the texts, not of the list
    document.fonts.addEventListener('loadingdone', measure);

    return () => {
      resize.disconnect();
      content.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, [listRef]);
}
