import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, createRoute, Outlet } from '@tanstack/react-router';
import { LoadingState } from '@/components/ui/LoadingState';
import { AdminPage } from '@/features/admin';
import { AuthenticatedLayout, currentUserQuery, requireRole, SignInFailedPage, toSignInFailureReason } from '@/features/auth';
import { HomePage } from '@/features/home';
import { AppErrorComponent, AppNotFoundComponent } from './errorComponent';

/** What every route's loaders and guards receive */
export interface RouterContext {
  queryClient: QueryClient;
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  errorComponent: AppErrorComponent,
  notFoundComponent: AppNotFoundComponent,
});

/** Public: explains a failed sign-in without calling the API */
const signInFailedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in-failed',
  validateSearch: (search: Record<string, unknown>) => ({ reason: toSignInFailureReason(search.reason) }),
  component: function SignInFailedRoute() {
    const { reason } = signInFailedRoute.useSearch();
    return <SignInFailedPage reason={reason} />;
  },
});

/**
 * Every page that needs a session sits under this pathless layout.
 * Loading the person first means a visitor without a session goes to sign-in before any page renders.
 */
export const authenticatedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  beforeLoad: ({ context }) => context.queryClient.ensureQueryData(currentUserQuery),
  pendingComponent: () => <LoadingState label="Signing you in…" />,
  component: AuthenticatedLayout,
});

const homeRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/',
  component: HomePage,
});

const adminRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/admin',
  beforeLoad: async ({ context }) => requireRole(await context.queryClient.ensureQueryData(currentUserQuery), 'admin'),
  component: AdminPage,
});

export const routeTree = rootRoute.addChildren([
  signInFailedRoute,
  authenticatedRoute.addChildren([homeRoute, adminRoute]),
]);
