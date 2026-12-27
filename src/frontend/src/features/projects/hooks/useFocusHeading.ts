import { useRouter } from '@tanstack/react-router';
import { useEffect, useRef, type RefObject } from 'react';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The page that opens gives focus to its heading, because the control that was pressed is gone */
    focusHeading?: boolean;
  }
}

/** For the heading of a page: focus goes there when the navigation asked for it with `state: { focusHeading: true }` */
export function useFocusHeading(): RefObject<HTMLHeadingElement | null> {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (router.state.location.state.focusHeading) {
      headingRef.current?.focus();
    }
  }, [router]);

  return headingRef;
}
