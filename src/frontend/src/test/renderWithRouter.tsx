import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider, type AnyRoute } from '@tanstack/react-router';
import { render, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { AppProviders } from '@/app/providers';

interface RenderWithRouterOptions {
  /** The address the test starts at */
  initialPath?: string;
}

/**
 * Renders a route tree at `initialPath` with memory history and a fresh query cache that never retries.
 */
export function renderWithRouter(routeTree: AnyRoute, { initialPath = '/' }: RenderWithRouterOptions = {}) {
  // The API client builds the sign-in return address from window.location, which the browser history keeps in step
  window.history.replaceState(null, '', initialPath);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    context: { queryClient },
  });

  const result = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return {
    ...result,
    router,
    queryClient,
    /**
     * Waits until every read has its answer. Use it before the test changes what the server holds and the page reads again:
     * while the first read still runs, the page waits for that one and shows the state from before the change.
     */
    settled: () => waitFor(() => expect(queryClient.isFetching()).toBe(0)),
  };
}
