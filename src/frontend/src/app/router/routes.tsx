import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, createRoute, notFound, Outlet, redirect } from '@tanstack/react-router';
import { FilePlus, FileText, Folder, Folders, Printer, ShieldCheck } from 'lucide-react';
import { LoadingState } from '@/components/ui/LoadingState';
import { AdminPage } from '@/features/admin';
import { AuthenticatedLayout, currentUserQuery, requireRole, SignInFailedPage, toSignInFailureReason } from '@/features/auth';
import { HomePage } from '@/features/home';
import {
  EstimationSettingsPage,
  GeneralSettingsPage,
  NewProjectDocumentPage,
  partsFromText,
  projectAreasQuery,
  ProjectBoundariesPage,
  projectBoundariesQuery,
  ProjectAreasPage,
  ProjectDocumentName,
  ProjectDocumentNotFound,
  ProjectDocumentPage,
  projectDocumentQuery,
  projectDocumentsQuery,
  ProjectDocumentsPage,
  ProjectExportPage,
  ProjectLayout,
  projectModulesQuery,
  ProjectName,
  projectQuery,
  ProjectReportPage,
  ProjectRisksPage,
  projectRisksQuery,
  projectVariantsQuery,
  projectSections,
  ProjectSettingsPage,
  ProjectSummaryPage,
  ProjectVariantsPage,
  ProjectWorkItemsPage,
  projectWorkItemsQuery,
  RisksSettingsPage,
  settingsPages,
  WarrantySettingsPage,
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

// The ids of projects and documents are GUIDs; anything else is an unknown address
const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One project. An unknown id, a deleted project and one the person is not a member of all show
 * "page not found" (FR-005), as does a malformed id.
 */
export const projectRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/projects/$projectId',
  staticData: { breadcrumb: { icon: Folder, text: ProjectName, opens: 'summary' } },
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
    // For the menu, which shows the documents when they arrive. No section waits for them, and the overview reports a failure
    context.queryClient.ensureQueryData(projectDocumentsQuery(params.projectId)).catch(() => undefined);
    // For every section, because entries can have a module and a chosen variant counts everywhere (018 research R-16)
    void context.queryClient.prefetchQuery(projectModulesQuery(params.projectId));
    void context.queryClient.prefetchQuery(projectVariantsQuery(params.projectId));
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

/** A project's address without a section opens Summary */
const projectIndexRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId/summary', params, replace: true });
  },
});

/**
 * The documents of a project. Its pages are children, so each adds its crumb after "Documents".
 * Each of them loads the list again, so the menu shows what other members changed.
 */
const projectDocumentsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'documents',
  staticData: { breadcrumb: projectSections.documents },
  errorComponent: SectionErrorComponent,
  component: Outlet,
});

const loadDocuments = ({ context, params }: { context: RouterContext; params: { projectId: string } }) =>
  context.queryClient.ensureQueryData({ ...projectDocumentsQuery(params.projectId), revalidateIfStale: true });

const projectDocumentsIndexRoute = createRoute({
  getParentRoute: () => projectDocumentsRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  loader: loadDocuments,
  pendingComponent: () => <LoadingState label="Loading the documents…" />,
  component: function ProjectDocumentsRoute() {
    const { projectId } = projectDocumentsIndexRoute.useParams();
    return <ProjectDocumentsPage projectId={projectId} />;
  },
});

const newProjectDocumentRoute = createRoute({
  getParentRoute: () => projectDocumentsRoute,
  path: 'new',
  staticData: { breadcrumb: { icon: FilePlus, text: 'New document' } },
  loader: loadDocuments,
  pendingComponent: () => <LoadingState label="Loading the documents…" />,
  component: function NewProjectDocumentRoute() {
    const { projectId } = newProjectDocumentRoute.useParams();
    return <NewProjectDocumentPage projectId={projectId} />;
  },
});

/** One document. A malformed id, an unknown one and a deleted document are states of the page: the project around it stays usable */
const projectDocumentRoute = createRoute({
  getParentRoute: () => projectDocumentsRoute,
  path: '$documentId',
  staticData: { breadcrumb: { icon: FileText, text: ProjectDocumentName, fallbackText: 'Document' } },
  params: {
    parse: ({ documentId }) => ({ documentId: documentId.toLowerCase() }),
    stringify: ({ documentId }) => ({ documentId }),
  },
  loader: async ({ context, params }) => {
    // The page works without the list, which is only for the menu and the check of names
    loadDocuments({ context, params }).catch(() => undefined);
    if (!guidPattern.test(params.documentId)) {
      return;
    }
    try {
      await context.queryClient.ensureQueryData({ ...projectDocumentQuery(params.projectId, params.documentId), revalidateIfStale: true });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
  },
  pendingComponent: () => <LoadingState label="Loading the document…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectDocumentRoute() {
    const { projectId, documentId } = projectDocumentRoute.useParams();
    return guidPattern.test(documentId) ? (
      <ProjectDocumentPage key={documentId} projectId={projectId} documentId={documentId} />
    ) : (
      <ProjectDocumentNotFound projectId={projectId} />
    );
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

const projectBoundariesRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'boundaries',
  staticData: { breadcrumb: projectSections.boundaries },
  // Without the documents, which only name the sources
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectBoundariesQuery(params.projectId)),
  pendingComponent: () => <LoadingState label="Loading the boundaries…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectBoundariesRoute() {
    const { projectId } = projectBoundariesRoute.useParams();
    return <ProjectBoundariesPage projectId={projectId} />;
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

const projectRisksRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'risks',
  staticData: { breadcrumb: projectSections.risks },
  // Without the work items and boundaries, which only name the links and give the numbers
  loader: ({ context, params }) => context.queryClient.ensureQueryData(projectRisksQuery(params.projectId)),
  pendingComponent: () => <LoadingState label="Loading the risks…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectRisksRoute() {
    const { projectId } = projectRisksRoute.useParams();
    return <ProjectRisksPage projectId={projectId} />;
  },
});

/** Starts the reads that a summary of the project needs, without waiting for them */
function startSummaryReads({ context: { queryClient }, params: { projectId } }: { context: RouterContext; params: { projectId: string } }) {
  void queryClient.prefetchQuery(projectAreasQuery(projectId));
  void queryClient.prefetchQuery(projectWorkItemsQuery(projectId));
  void queryClient.prefetchQuery(projectRisksQuery(projectId));
  void queryClient.prefetchQuery(projectBoundariesQuery(projectId));
}

const projectVariantsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'variants',
  staticData: { breadcrumb: projectSections.variants },
  loader: ({ context, params }) => {
    // Only for the numbers, which appear when they are there
    startSummaryReads({ context, params });
    return context.queryClient.ensureQueryData(projectModulesQuery(params.projectId));
  },
  pendingComponent: () => <LoadingState label="Loading the modules…" />,
  errorComponent: SectionErrorComponent,
  component: function ProjectVariantsRoute() {
    const { projectId } = projectVariantsRoute.useParams();
    return <ProjectVariantsPage projectId={projectId} />;
  },
});

const projectSummaryRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'summary',
  staticData: { breadcrumb: projectSections.summary },
  // Starts the reads and waits for none: each part of the page shows its own state, so one that fails leaves the others alone (015 R-06)
  loader: startSummaryReads,
  errorComponent: SectionErrorComponent,
  component: function ProjectSummaryRoute() {
    const { projectId } = projectSummaryRoute.useParams();
    return <ProjectSummaryPage projectId={projectId} />;
  },
});

/** The export of a project. Its report is a child, so it adds its crumb after "Export" */
const projectExportRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'export',
  staticData: { breadcrumb: projectSections.export },
  errorComponent: SectionErrorComponent,
  component: Outlet,
});

const projectExportIndexRoute = createRoute({
  getParentRoute: () => projectExportRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  // Starts the reads and waits for none, as Summary does. They only tell which parts are empty (017 R-13)
  loader: startSummaryReads,
  component: function ProjectExportRoute() {
    const { projectId } = projectExportIndexRoute.useParams();
    return <ProjectExportPage projectId={projectId} />;
  },
});

/** The parts and the variant stand in the address, so a reload and a link show the same ones. Without a variant, it is all work. The note never does (017 R-12) */
const projectReportRoute = createRoute({
  getParentRoute: () => projectExportRoute,
  path: 'report',
  staticData: { breadcrumb: { icon: Printer, text: 'Report' } },
  validateSearch: (search: Record<string, unknown>) => ({
    parts: typeof search.parts === 'string' ? search.parts : '',
    ...(typeof search.variant === 'string' && { variant: search.variant }),
  }),
  beforeLoad: ({ params, search }) => {
    if (partsFromText(search.parts).size === 0) {
      throw redirect({ to: '/projects/$projectId/export', params: { projectId: params.projectId }, replace: true });
    }
  },
  component: function ProjectReportRoute() {
    const { projectId } = projectReportRoute.useParams();
    const { parts, variant = null } = projectReportRoute.useSearch();
    return <ProjectReportPage projectId={projectId} parts={parts} variantId={variant} />;
  },
});

/** The settings of a project. Its pages are children, so each adds its crumb after "Settings" */
const projectSettingsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'settings',
  staticData: { breadcrumb: projectSections.settings },
  component: Outlet,
});

const projectSettingsIndexRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: '/',
  staticData: { breadcrumb: 'inherited' },
  component: function ProjectSettingsRoute() {
    const { projectId } = projectSettingsIndexRoute.useParams();
    return <ProjectSettingsPage projectId={projectId} />;
  },
});

const generalSettingsRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: settingsPages.general.path,
  staticData: { breadcrumb: settingsPages.general },
  component: function GeneralSettingsRoute() {
    const { projectId } = generalSettingsRoute.useParams();
    return <GeneralSettingsPage projectId={projectId} />;
  },
});

const estimationSettingsRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: settingsPages.estimation.path,
  staticData: { breadcrumb: settingsPages.estimation },
  component: function EstimationSettingsRoute() {
    const { projectId } = estimationSettingsRoute.useParams();
    return <EstimationSettingsPage projectId={projectId} />;
  },
});

const risksSettingsRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: settingsPages.risks.path,
  staticData: { breadcrumb: settingsPages.risks },
  component: function RisksSettingsRoute() {
    const { projectId } = risksSettingsRoute.useParams();
    return <RisksSettingsPage projectId={projectId} />;
  },
});

const warrantySettingsRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: settingsPages.warranty.path,
  staticData: { breadcrumb: settingsPages.warranty },
  component: function WarrantySettingsRoute() {
    const { projectId } = warrantySettingsRoute.useParams();
    return <WarrantySettingsPage projectId={projectId} />;
  },
});

/** An unknown page of Settings falls back to the overview */
const unknownSettingsRoute = createRoute({
  getParentRoute: () => projectSettingsRoute,
  path: '$',
  staticData: { breadcrumb: 'inherited' },
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId/settings', params: { projectId: params.projectId }, replace: true });
  },
});

/** An unknown section falls back to Summary */
const projectUnknownSectionRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '$',
  staticData: { breadcrumb: 'inherited' },
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/projects/$projectId/summary', params: { projectId: params.projectId }, replace: true });
  },
});

export const routeTree = rootRoute.addChildren([
  signInFailedRoute,
  authenticatedRoute.addChildren([
    homeRoute,
    adminRoute,
    projectRoute.addChildren([
      projectIndexRoute,
      projectDocumentsRoute.addChildren([projectDocumentsIndexRoute, newProjectDocumentRoute, projectDocumentRoute]),
      projectBoundariesRoute,
      projectAreasRoute,
      projectWorkItemsRoute,
      projectRisksRoute,
      projectVariantsRoute,
      projectSummaryRoute,
      projectExportRoute.addChildren([projectExportIndexRoute, projectReportRoute]),
      projectSettingsRoute.addChildren([
        projectSettingsIndexRoute,
        generalSettingsRoute,
        estimationSettingsRoute,
        risksSettingsRoute,
        warrantySettingsRoute,
        unknownSettingsRoute,
      ]),
      projectUnknownSectionRoute,
    ]),
  ]),
]);
