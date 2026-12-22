import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, createRoute, notFound, Outlet, redirect } from '@tanstack/react-router';
import { Folder, Folders, ShieldCheck } from 'lucide-react';
import { LoadingState } from '@/components/ui/LoadingState';
import { AdminPage } from '@/features/admin';
import { AuthenticatedLayout, currentUserQuery, requireRole, SignInFailedPage, toSignInFailureReason } from '@/features/auth';
import { HomePage } from '@/features/home';
import {
  projectAreasQuery,
  ProjectAreasPage,
  ProjectDescriptionPage,
  ProjectLayout,
  ProjectName,
  projectQuery,
  projectSections,
  ProjectSettingsPage,
  ProjectWorkItemsPage,
  projectWorkItemsQuery,
} from '@/features/projects';
import { ApiError } from '@/lib/api/errors';
import { AppErrorComponent, AppNotFoundComponent, SectionErrorComponent } from './errorComponent';
import { RouteBreadcrumbs } from './RouteBreadcrumbs';

/** What every route's loaders and guards receive */
export interface RouterContext {
  queryClient: QueryClient;
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  staticData: { breadcrumb: 'none' },
  component: Outlet,
  errorComponent: AppErrorComponent,
  notFoundComponent: AppNotFoundComponent,
});

/** Public: explains a failed sign-in without calling the API */
const signInFailedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in-failed',
  staticData: { breadcrumb: 'none' },
  validateSearch: (search: Record<string, unknown>) => ({ reason: toSignInFailureReason(search.reason) }),
  component: function SignInFailedRoute() {
    const { reason } = signInFailedRoute.useSearch();
    return <SignInFailedPage reason={reason} />;
  },
});

/**
 * Every page that needs a session sits under this pathless layout.
 * Its address is the projects home, so it declares the first crumb of every page.
 * Loading the person first means a visitor without a session goes to sign-in before any page renders.
 */
export const authenticatedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  staticData: { breadcrumb: { icon: Folders, text: 'Projects' } },
  beforeLoad: ({ context }) => context.queryClient.ensureQueryData(currentUserQuery),
  pendingComponent: () => <LoadingState label="Signing you in…" />,
  component: () => <AuthenticatedLayout breadcrumbs={<RouteBreadcrumbs />} />,
});

const homeRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  component: HomePage,
});

const adminRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/admin',
  staticData: { breadcrumb: { icon: ShieldCheck, text: 'Administration' } },
  beforeLoad: async ({ context }) => requireRole(await context.queryClient.ensureQueryData(currentUserQuery), 'admin'),
  component: AdminPage,
});

// A project id is a GUID; anything else is an unknown address
const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One project. An unknown id, a deleted project and one the person is not a member of all show
 * "page not found" (FR-005), as does a malformed id.
 */
export const projectRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/projects/$projectId',
  staticData: { breadcrumb: { icon: Folder, text: ProjectName, opens: 'description' } },
  params: {
    parse: ({ projectId }) => {
      if (!guidPattern.test(projectId)) {
        throw notFound();
      }
      return { projectId: projectId.toLowerCase() };
    },
    stringify: ({ projectId }) => ({ projectId }),
  },
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(projectQuery(params.projectId));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw notFound();
      }
      throw error;
    }
  },
  pendingComponent: () => <LoadingState label="Loading the project…" />,
  component: function ProjectRoute() {
    const { projectId } = projectRoute.useParams();
    return <ProjectLayout projectId={projectId} />;
  },
});

/** A project's address without a section opens Description */
const projectIndexRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId/description', params, replace: true });
  },
});

const projectDescriptionRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'description',
  staticData: { breadcrumb: projectSections.description },
  component: function ProjectDescriptionRoute() {
    const { projectId } = projectDescriptionRoute.useParams();
    return <ProjectDescriptionPage projectId={projectId} />;
  },
});

const projectAreasRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'areas',
  staticData: { breadcrumb: projectSections.areas },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectAreasQuery(params.projectId)),
  pendingComponent: () => <LoadingState label="Loading the areas…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectAreasRoute() {
    const { projectId } = projectAreasRoute.useParams();
    return <ProjectAreasPage projectId={projectId} />;
  },
});

const projectWorkItemsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'work-items',
  staticData: { breadcrumb: projectSections.workItems },
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(projectAreasQuery(params.projectId)),
      context.queryClient.ensureQueryData(projectWorkItemsQuery(params.projectId)),
    ]),
  pendingComponent: () => <LoadingState label="Loading the work items…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectWorkItemsRoute() {
    const { projectId } = projectWorkItemsRoute.useParams();
    return <ProjectWorkItemsPage projectId={projectId} />;
  },
});

const projectSettingsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'settings',
  staticData: { breadcrumb: projectSections.settings },
  component: function ProjectSettingsRoute() {
    const { projectId } = projectSettingsRoute.useParams();
    return <ProjectSettingsPage projectId={projectId} />;
  },
});

/** An unknown section falls back to Description (FR-018) */
const projectUnknownSectionRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '$',
  staticData: { breadcrumb: 'inherited' },
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId/description', params: { projectId: params.projectId }, replace: true });
  },
});

export const routeTree = rootRoute.addChildren([
  signInFailedRoute,
  authenticatedRoute.addChildren([
    homeRoute,
    adminRoute,
    projectRoute.addChildren([
      projectIndexRoute,
      projectDescriptionRoute,
      projectAreasRoute,
      projectWorkItemsRoute,
      projectSettingsRoute,
      projectUnknownSectionRoute,
    ]),
  ]),
]);
