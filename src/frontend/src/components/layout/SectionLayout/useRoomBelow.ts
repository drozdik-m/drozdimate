import { useLayoutEffect, type RefObject } from 'react';
import { plainNumber } from '@/lib/numbers';

/**
 * Keeps the custom property `--top-edge` of an element at its distance from the top of the window, so its styles can limit it to the
 * room below (014 research R-11). What stands above it differs from page to page and leaves the window when the page is scrolled.
 */
export function useRoomBelow(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    let frame: number | undefined;
    const measure = () => {
      frame = undefined;
      element.style.setProperty('--top-edge', `${plainNumber(Math.round(element.getBoundingClientRect().top))}px`);
    };
    const measureOnce = () => {
      frame ??= requestAnimationFrame(measure);
    };
    measure();

    window.addEventListener('scroll', measureOnce, { passive: true });
    window.addEventListener('resize', measureOnce);
    // What stands above can also change its size, such as a new name of the project. Not in jsdom
    const page = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measureOnce);
    page?.observe(document.body);
    return () => {
      window.removeEventListener('scroll', measureOnce);
      window.removeEventListener('resize', measureOnce);
      page?.disconnect();
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
    };
  }, [ref]);
}
