import { useLayoutEffect, type RefObject } from 'react';

/** For a box that scrolls inside itself: whenever another entry becomes the current one, the box brings it into sight and the page stays where it is */
export function useCurrentInSight(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }

    let shown: Element | null = null;
    const showCurrent = () => {
      const current = box.querySelector('[aria-current="page"]');
      if (current && current !== shown) {
        const entry = current.getBoundingClientRect();
        const frame = box.getBoundingClientRect();
        // Half an entry of room, so its frame is not cut and the next entry shows that the list goes on
        const room = entry.height / 2;
        // An entry without a height is not displayed
        if (entry.height > 0) {
          box.scrollTop += Math.min(0, entry.top - room - frame.top) + Math.max(0, entry.bottom + room - frame.bottom);
        }
      }
      shown = current;
    };
    showCurrent();

    // A router link sets aria-current itself, so the change is not visible in the properties here
    const observer = new MutationObserver(showCurrent);
    observer.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current'] });
    return () => observer.disconnect();
  }, [ref]);
}
