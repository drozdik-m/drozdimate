import { useState, type ReactNode } from 'react';
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router';

/**
 * Gives router links in a test or a story an address. Following one changes nothing on screen, because there are no pages.
 * Only the context is provided: `RouterProvider` would render routes, and later than the test or the story's `play` starts.
 */
export function MemoryRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() => createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() }));
  return <RouterContextProvider router={router}>{children}</RouterContextProvider>;
}
