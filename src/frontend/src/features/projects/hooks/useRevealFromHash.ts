import { useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

/**
 * Shows the entry that the address names, such as `#item-{id}`, as the page shows a restored one: it opens what hides the entry
 * and focuses its handle (012 research R-14).
 */
export function useRevealFromHash(prefix: 'item-' | 'boundary-', queue: { show: (id: string) => void }) {
  const hash = useLocation({ select: (location) => location.hash });
  // Read once: later the person has moved on, and a new render must not take them back
  const [id] = useState(() => (hash.startsWith(prefix) ? hash.slice(prefix.length) : undefined));

  useEffect(() => {
    if (id !== undefined) {
      queue.show(id);
    }
  }, [id, queue]);
}
