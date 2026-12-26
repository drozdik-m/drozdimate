import { useState } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router';

/**
 * Gives router links in a story an address. Following one changes nothing on screen, because the story has no pages.
 * Only the context is provided: `RouterProvider` would render routes, and later than the story's `play` starts.
 */
export const withRouter: Decorator = function WithRouter(Story) {
  const [router] = useState(() => createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() }));
  return (
    <RouterContextProvider router={router}>
      <Story />
    </RouterContextProvider>
  );
};
