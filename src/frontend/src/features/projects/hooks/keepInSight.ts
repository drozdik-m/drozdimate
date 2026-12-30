/**
 * Scrolls a list as little as needed to show the element that just got the focus. Rows out of sight have an estimated height, and
 * those above the element may get their real one in the next frames, which moves it away; so it looks once more after them.
 */
export function keepInSight(element: HTMLElement) {
  // jsdom has no layout and no such method
  const scroll = () => element.scrollIntoView?.({ block: 'nearest' });

  scroll();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (document.activeElement === element) {
        scroll();
      }
    }),
  );
}
