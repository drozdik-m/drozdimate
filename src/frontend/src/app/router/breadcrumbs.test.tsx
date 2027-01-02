import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it, vi } from 'vitest';
import type { RouteBreadcrumb } from '@/app/router/breadcrumb';
import { routeTree } from '@/app/router/routes';
import { documentsServer, storedDocument } from '@/test/documentsServer';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const base = `/projects/${projectId}`;
const areasUrl = '*/api/projects/:id/areas';
const documentsUrl = '*/api/projects/:id/documents';
const brief = storedDocument('Brief');
const areasModel = { version: 'v1', shareTotal: 0, sharesComplete: false, items: [] };

/** A signed-in administrator with one project, "Garden", that can be renamed */
function application() {
  const project = { id: projectId, name: 'Garden', version: '0193f0c2-0000-7000-8000-000000000001', estimation: defaultEstimationModel, ...defaultWarrantyModel };
  server.use(
    currentUser({ roles: ['user', 'admin'] }),
    projectList([{ id: projectId, name: 'Garden' }]),
    http.get('*/api/admin/summary', () => HttpResponse.json({ userCount: 1 })),
    http.get('*/api/projects/:id', ({ params }) => (params.id === projectId ? HttpResponse.json(project) : problem(404))),
    http.get(areasUrl, () => HttpResponse.json(areasModel)),
    http.get('*/api/projects/:id/work-items', () => HttpResponse.json({ items: [] })),
    http.get('*/api/projects/:id/boundaries', () => HttpResponse.json({ items: [] })),
    http.get('*/api/projects/:id/risks', () => HttpResponse.json({ items: [] })),
    ...documentsServer([brief]).handlers,
  );
}

const breadcrumbs = () => screen.findByRole('navigation', { name: 'Breadcrumbs' });
const texts = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole('listitem')
    .map((item) => item.textContent);

async function expectNoBreadcrumbsOn(heading: string) {
  expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).not.toBeInTheDocument();
}

describe('breadcrumbs of each page', () => {
  const home = ['Projects', '/'];
  const garden = ['Garden', `${base}/summary`];
  const documents = ['Documents', `${base}/documents`];
  const settings = ['Settings', `${base}/settings`];

  it.each([
    ['/', [], 'Projects'],
    ['/admin', [home], 'Administration'],
    [`${base}/documents`, [home, garden], 'Documents'],
    [`${base}/documents/new`, [home, garden, documents], 'New document'],
    [`${base}/documents/${brief.id}`, [home, garden, documents], 'Brief'],
    // Neither exists, but the project around them does
    [`${base}/documents/0193f0f0-0000-7000-8000-ffffffffffff`, [home, garden, documents], 'Document'],
    [`${base}/documents/not-a-guid`, [home, garden, documents], 'Document'],
    [`${base}/boundaries`, [home, garden], 'Boundaries'],
    [`${base}/areas`, [home, garden], 'Areas'],
    [`${base}/work-items`, [home, garden], 'Work items'],
    [`${base}/risks`, [home, garden], 'Risks'],
    [`${base}/variants`, [home, garden], 'Variants'],
    [`${base}/summary`, [home, garden], 'Summary'],
    [`${base}/export`, [home, garden], 'Export'],
    [`${base}/export/report?parts=boundaries`, [home, garden, ['Export', `${base}/export`]], 'Report'],
    [`${base}/settings`, [home, garden], 'Settings'],
    [`${base}/settings/general`, [home, garden, settings], 'General'],
    [`${base}/settings/estimation`, [home, garden, settings], 'Estimation'],
    [`${base}/settings/risks`, [home, garden, settings], 'Risks'],
    [`${base}/settings/warranty`, [home, garden, settings], 'Warranty'],
    // An unknown page of Settings redirects to the overview
    [`${base}/settings/no-such-page`, [home, garden], 'Settings'],
    // These only redirect to Summary, also the address the description had
    [base, [home, garden], 'Summary'],
    [`${base}/no-such-section`, [home, garden], 'Summary'],
    [`${base}/description`, [home, garden], 'Summary'],
  ])('%s', async (path, parents, current) => {
    application();

    renderWithRouter(routeTree, { initialPath: path });

    const nav = await breadcrumbs();
    await waitFor(() => expect(texts(nav)).toEqual([...parents.map(([name]) => name), current]));
    const links = within(nav).queryAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(parents);
    // Only the last crumb is the current page, also where the project's crumb has the same address
    const marked = [...nav.querySelectorAll('[aria-current]')];
    expect(marked.map((element) => element.textContent)).toEqual([current]);
  });
});

describe('going back', () => {
  it('leads through the parents, with the same breadcrumbs as when arriving by address', async () => {
    application();
    const { router } = renderWithRouter(routeTree, { initialPath: `${base}/areas` });

    await userEvent.click(within(await breadcrumbs()).getByRole('link', { name: 'Garden' }));
    await waitFor(async () => expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Summary']));
    expect(router.state.location.pathname).toBe(`${base}/summary`);

    await userEvent.click(within(await breadcrumbs()).getByRole('link', { name: 'Projects' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects']);

    await userEvent.click(await screen.findByRole('link', { name: 'Garden' }));
    await waitFor(async () => expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Summary']));
  });

  it('asks about unsaved text before it would be lost', async () => {
    application();
    const { router } = renderWithRouter(routeTree, { initialPath: `${base}/settings/general` });
    await userEvent.type(await screen.findByRole('textbox', { name: /Project name/ }), ' draft');

    await userEvent.click(within(await breadcrumbs()).getByRole('link', { name: 'Garden' }));
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Stay' }));

    expect(router.state.location.pathname).toBe(`${base}/settings/general`);
    expect(await screen.findByRole('textbox', { name: /Project name/ })).toHaveValue('Garden draft');
  });
});

describe('a changing project', () => {
  it('shows the new name together with the heading after a rename', async () => {
    application();
    const { queryClient } = renderWithRouter(routeTree, { initialPath: `${base}/settings` });
    await waitFor(async () => expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Settings']));

    // What saving the name does with the server's answer
    act(() => {
      queryClient.setQueryData(['projects', 'detail', projectId], (old: object | undefined) => old && { ...old, name: 'Orchard' });
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Orchard' })).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Orchard', 'Settings']);
  });
});

describe('loading', () => {
  it('shows none until the project is known', async () => {
    application();
    let answer: (() => void) | undefined;
    server.use(
      http.get('*/api/projects/:id', async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return HttpResponse.json({ id: projectId, name: 'Garden', version: 'v1', estimation: defaultEstimationModel, ...defaultWarrantyModel });
      }),
    );
    renderWithRouter(routeTree, { initialPath: `${base}/documents` });

    expect(await screen.findByText('Loading the project…')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).not.toBeInTheDocument();

    answer?.();
    await waitFor(async () => expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Documents']));
  });

  it('belongs to the page shown while a section loads', async () => {
    application();
    let answer: (() => void) | undefined;
    server.use(
      http.get(areasUrl, async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return HttpResponse.json(areasModel);
      }),
    );
    renderWithRouter(routeTree, { initialPath: `${base}/settings` });
    await waitFor(async () => expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Settings']));

    await userEvent.click(screen.getByRole('link', { name: 'Areas' }));
    await waitFor(() => expect(answer).toBeDefined());
    // Settings is still on screen
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Settings']);

    // Then the section's own progress takes its place
    expect(await screen.findByText('Loading the areas…')).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Areas']);
    answer?.();
  });
});

describe('a section that fails to load', () => {
  it.each([
    ['documents', documentsUrl, 'Documents', { version: 'v1', items: [] }],
    ['boundaries', '*/api/projects/:id/boundaries', 'Boundaries', { items: [] }],
    ['areas', areasUrl, 'Areas', areasModel],
    ['work-items', '*/api/projects/:id/work-items', 'Work items', { items: [] }],
    ['risks', '*/api/projects/:id/risks', 'Risks', { items: [] }],
    ['variants', '*/api/projects/:id/modules', 'Variants', { items: [] }],
  ])('keeps the project usable around %s and can try again', async (section, url, name, model) => {
    application();
    let failing = true;
    server.use(http.get(url, () => (failing ? problem(500, { traceId: 'abc123' }) : HttpResponse.json(model))));
    const { settled } = renderWithRouter(routeTree, { initialPath: `${base}/${section}` });

    expect(await screen.findByRole('alert')).toHaveTextContent('This section could not be loaded. Reference: abc123');
    expect(screen.getByRole('heading', { level: 1, name: 'Garden' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Project sections' })).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', name]);

    await settled();
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(await screen.findByRole('heading', { level: 2, name })).toBeInTheDocument();
  });

  it('keeps the breadcrumbs with "Document" when a document cannot be loaded, and gets its name with another try', async () => {
    application();
    let failing = true;
    server.use(http.get(`${documentsUrl}/:documentId`, () => (failing ? problem(500, { traceId: 'abc123' }) : HttpResponse.json(brief))));
    renderWithRouter(routeTree, { initialPath: `${base}/documents/${brief.id}` });

    expect(await screen.findByRole('alert')).toHaveTextContent('This section could not be loaded. Reference: abc123');
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Documents', 'Document']);

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Brief' })).toBeInTheDocument();
    expect(texts(await breadcrumbs())).toEqual(['Projects', 'Garden', 'Documents', 'Brief']);
  });

  it('says that the project is gone and leads home', async () => {
    application();
    server.use(http.get(areasUrl, () => problem(404)));
    renderWithRouter(routeTree, { initialPath: `${base}/areas` });

    expect(await screen.findByRole('alert')).toHaveTextContent('This project no longer exists, or you are no longer a member.');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    await userEvent.click(within(await breadcrumbs()).getByRole('link', { name: 'Projects' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  });

  it.each([
    ['403', () => problem(403), 'No permission'],
    ['503', () => problem(503), 'Service unavailable'],
    ['lost connection', () => HttpResponse.error(), 'Service unavailable'],
  ])('leaves a %s to the page for the whole application', async (_case, answer, heading) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    application();
    server.use(http.get(areasUrl, answer));
    renderWithRouter(routeTree, { initialPath: `${base}/areas` });

    await expectNoBreadcrumbsOn(heading);
  });
});

describe('pages without breadcrumbs', () => {
  it.each([
    ['an unknown address', '/no/such/page', 'Page not found'],
    ['an unknown project', '/projects/0193f0b6-0000-7000-8000-0000000000ff', 'Page not found'],
    ['a failed sign-in', '/sign-in-failed?reason=cancelled', undefined],
  ])('%s', async (_case, path, heading) => {
    application();
    renderWithRouter(routeTree, { initialPath: path });

    if (heading) {
      await expectNoBreadcrumbsOn(heading);
    } else {
      await screen.findByRole('heading', { level: 1 });
      expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).not.toBeInTheDocument();
    }
  });

  it('no permission, whether the route or the server refuses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    application();
    server.use(http.get('*/api/admin/summary', () => problem(403)));
    const refusedByServer = renderWithRouter(routeTree, { initialPath: '/admin' });
    await expectNoBreadcrumbsOn('No permission');
    refusedByServer.unmount();

    server.use(currentUser({ roles: ['user'] }));
    renderWithRouter(routeTree, { initialPath: '/admin' });
    await expectNoBreadcrumbsOn('No permission');
  });

  it('a server error and an unavailable service', async () => {
    server.use(http.get('*/api/auth/me', () => problem(500)));
    const failed = renderWithRouter(routeTree);
    await screen.findByText('Error 500');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).not.toBeInTheDocument();
    failed.unmount();

    server.use(http.get('*/api/auth/me', () => problem(503)));
    renderWithRouter(routeTree);
    await expectNoBreadcrumbsOn('Service unavailable');
  });

  it('a person without access', async () => {
    server.use(currentUser({ roles: [] }));
    renderWithRouter(routeTree);

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).not.toBeInTheDocument();
  });
});

interface DeclaredRoute {
  id: string;
  options: { path?: string; component?: unknown; staticData?: { breadcrumb?: RouteBreadcrumb } };
  children?: DeclaredRoute[];
}

/**
 * The constitution's rule. The compiler already demands a value on every route,
 * but it cannot tell a justified exemption from a convenient one.
 */
describe('every route declares its breadcrumb', () => {
  const collect = (route: DeclaredRoute): DeclaredRoute[] => [route, ...(route.children ?? []).flatMap(collect)];
  // Creating a router gives the routes their ids
  const routes = () => {
    application();
    const { router, unmount } = renderWithRouter(routeTree);
    unmount();
    return collect(router.routeTree as unknown as DeclaredRoute);
  };
  const idsWhere = (matches: (route: DeclaredRoute) => boolean) =>
    routes()
      .filter(matches)
      .map((route) => route.id);

  it('has a value on every route', () => {
    expect(idsWhere((route) => route.options.staticData?.breadcrumb === undefined)).toEqual([]);
  });

  it('exempts only the pages the user agreed to', () => {
    expect(idsWhere((route) => route.options.staticData?.breadcrumb === 'none')).toEqual(['__root__', '/sign-in-failed']);
  });

  it('inherits only on index routes and redirects', () => {
    const isIndex = (route: DeclaredRoute) => route.options.path === '/';
    const onlyRedirects = (route: DeclaredRoute) => route.options.component === undefined;
    expect(idsWhere((route) => route.options.staticData?.breadcrumb === 'inherited' && !isIndex(route) && !onlyRedirects(route))).toEqual([]);
  });
});
