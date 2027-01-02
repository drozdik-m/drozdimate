import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { components } from '@/lib/api/schema';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';

const summary = (userCount: number) => http.get('*/api/admin/summary', () => HttpResponse.json({ userCount }));

describe('role-based access', () => {
  it('shows the no-access page, and no app content, to someone without the user role', async () => {
    server.use(currentUser({ roles: [] }));

    renderWithRouter(routeTree, { initialPath: '/' });

    expect(await screen.findByRole('heading', { level: 1, name: 'No access' })).toBeInTheDocument();
    expect(screen.getByText(/not allowed to use Drozdimate/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Projects' })).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('stops a user without the admin role at /admin before asking the server', async () => {
    let asked = false;
    server.use(
      currentUser({ roles: ['user'] }),
      http.get('*/api/admin/summary', () => {
        asked = true;
        return HttpResponse.json({ userCount: 1 });
      }),
    );

    renderWithRouter(routeTree, { initialPath: '/admin' });

    expect(await screen.findByRole('heading', { level: 1, name: 'No permission' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to home page' })).toHaveAttribute('href', '/');
    expect(asked).toBe(false);
  });

  it('shows the no-permission page when the server answers 403', async () => {
    // The role was removed in the identity provider after this session started
    server.use(currentUser({ roles: ['user', 'admin'] }), http.get('*/api/admin/summary', () => problem(403)));

    renderWithRouter(routeTree, { initialPath: '/admin' });

    expect(await screen.findByRole('heading', { level: 1, name: 'No permission' })).toBeInTheDocument();
  });

  it('shows an admin the number of people', async () => {
    server.use(currentUser({ roles: ['user', 'admin'] }), summary(42));

    renderWithRouter(routeTree, { initialPath: '/admin' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Administration' })).toBeInTheDocument();
    expect(await screen.findByText(/people have signed in so far/)).toHaveTextContent('42 people have signed in so far.');
  });

  it('offers a retry when the figures fail to load', async () => {
    let calls = 0;
    server.use(
      currentUser({ roles: ['user', 'admin'] }),
      http.get('*/api/admin/summary', () => (++calls === 1 ? problem(500) : HttpResponse.json({ userCount: 1 }))),
    );
    renderWithRouter(routeTree, { initialPath: '/admin' });

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/person has signed in so far/)).toHaveTextContent('1 person has signed in so far.');
  });

  it('hides the admin link from a user without the admin role', async () => {
    server.use(currentUser({ roles: ['user'] }), projectList());

    renderWithRouter(routeTree, { initialPath: '/' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });

  it('takes an admin from the home page to the administration page', async () => {
    server.use(currentUser({ roles: ['user', 'admin'] }), projectList(), summary(3));
    renderWithRouter(routeTree, { initialPath: '/' });

    await userEvent.click(await screen.findByRole('link', { name: 'Administration' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Administration' })).toBeInTheDocument();
    expect(await screen.findByText(/people have signed in so far/)).toHaveTextContent('3 people have signed in so far.');
  });
});

describe('seeding the test project', () => {
  const seeded: components['schemas']['ProjectModel'] = {
    id: '0193f0b6-0000-7000-8000-000000000001',
    name: 'Test project',
    version: '0193f0c2-0000-7000-8000-000000000001',
    estimation: defaultEstimationModel,
    ...defaultWarrantyModel,
  };

  const failed = 'The seed failed and nothing was created. Try again.';
  const unknown = 'The server did not answer, so the project may exist already. Check your projects before you try again.';

  /** An administrator, a server that knows the seeded project, and `answer` for the seed */
  function setupSeed(answer: () => Response | Promise<Response> = () => HttpResponse.json(seeded, { status: 201 })) {
    let requests = 0;
    server.use(
      currentUser({ roles: ['user', 'admin'] }),
      summary(3),
      http.get('*/api/projects/:id', () => HttpResponse.json(seeded)),
      noDocuments(),
      http.post('*/api/admin/seeds/test-project', () => {
        requests++;
        return answer();
      }),
    );
    return { user: userEvent.setup(), requestCount: () => requests };
  }

  const cardButton = () => screen.findByRole('button', { name: 'Seed Test Project' });

  async function openDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await cardButton());
    return within(await screen.findByRole('alertdialog', { name: 'Seed Test Project?' }));
  }

  const expectDialogClosed = () => waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

  it('explains what seeds are', async () => {
    setupSeed();
    renderWithRouter(routeTree, { initialPath: '/admin' });

    const section = within(await screen.findByRole('region', { name: 'Seeds' }));

    expect(section.getByRole('heading', { level: 2, name: 'Seeds' })).toBeInTheDocument();
    expect(section.getByText('Seeds create sample data for testing. They only add data.')).toBeInTheDocument();
    expect(section.getByRole('heading', { level: 3, name: 'Test Project' })).toBeInTheDocument();
  });

  it.each([
    ['Cancel', (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('sends nothing when the dialog is left with %s', async (_, leave) => {
    const { user, requestCount } = setupSeed();
    renderWithRouter(routeTree, { initialPath: '/admin' });
    await openDialog(user);

    await leave(user);

    await expectDialogClosed();
    await waitFor(async () => expect(await cardButton()).toHaveFocus());
    expect(requestCount()).toBe(0);
  });

  it('sends one request per confirmation and cannot be left while it runs', async () => {
    let finish = () => {};
    const { user, requestCount } = setupSeed(
      () => new Promise<Response>((resolve) => (finish = () => resolve(HttpResponse.json(seeded, { status: 201 })))),
    );
    renderWithRouter(routeTree, { initialPath: '/admin' });
    const dialog = await openDialog(user);

    await user.dblClick(dialog.getByRole('button', { name: 'Seed' }));
    await waitFor(() => expect(requestCount()).toBe(1));
    await user.keyboard('{Escape}');

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    finish();

    await expectDialogClosed();
    expect(requestCount()).toBe(1);
  });

  it('says that the project was created and opens it', async () => {
    const { user } = setupSeed();
    const { router } = renderWithRouter(routeTree, { initialPath: '/admin' });
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    await expectDialogClosed();
    expect(await screen.findByText('Test project created')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open project' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Test project' })).toBeInTheDocument();
    expect(router.state.location.pathname).toContain(`/projects/${seeded.id}`);
  });

  it('shows the new project in a project list that was loaded before', async () => {
    const { user, requestCount } = setupSeed();
    server.use(http.get('*/api/projects', () => HttpResponse.json(requestCount() === 0 ? [] : [{ id: seeded.id, name: seeded.name }])));
    const { router } = renderWithRouter(routeTree, { initialPath: '/' });
    await screen.findByRole('heading', { name: 'No projects yet' });
    await user.click(screen.getByRole('link', { name: 'Administration' }));
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    await expectDialogClosed();
    await router.navigate({ to: '/' });

    expect(await screen.findByRole('link', { name: 'Test project' })).toBeInTheDocument();
  });

  it.each([
    ['an error of the server', () => problem(500), failed],
    ['an error page of a proxy', () => new HttpResponse('Error', { status: 500 }), unknown],
    ['a network failure', () => HttpResponse.error(), unknown],
  ])('stays open after %s, and another try succeeds', async (_, answer, message) => {
    let calls = 0;
    const { user } = setupSeed(() => (++calls === 1 ? answer() : HttpResponse.json(seeded, { status: 201 })));
    renderWithRouter(routeTree, { initialPath: '/admin' });
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(message);
    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    await expectDialogClosed();
    expect(await screen.findByText('Test project created')).toBeInTheDocument();
  });

  it('shows the no-permission page when the role was removed meanwhile', async () => {
    const { user } = setupSeed(() => problem(403));
    const { settled } = renderWithRouter(routeTree, { initialPath: '/admin' });
    const dialog = await openDialog(user);
    await settled();
    server.use(http.get('*/api/admin/summary', () => problem(403)));

    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'No permission' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('works when the figures fail to load', async () => {
    const { user } = setupSeed();
    server.use(http.get('*/api/admin/summary', () => problem(500)));
    renderWithRouter(routeTree, { initialPath: '/admin' });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    expect(await screen.findByText('Test project created')).toBeInTheDocument();
  });
});

describe('the way back to the projects', () => {
  it('leads from the administration page to the project list', async () => {
    server.use(currentUser({ roles: ['user', 'admin'] }), projectList(), summary(3));
    renderWithRouter(routeTree, { initialPath: '/admin' });

    await userEvent.click(await screen.findByRole('link', { name: 'Projects' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  });

  it('is there while the figures load and after they fail', async () => {
    let answer: (() => void) | undefined;
    server.use(
      currentUser({ roles: ['user', 'admin'] }),
      http.get('*/api/admin/summary', () => new Promise<Response>((resolve) => (answer = () => resolve(problem(500))))),
    );
    renderWithRouter(routeTree, { initialPath: '/admin' });

    expect(await screen.findByText('Loading the figures…')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();

    // The page shows progress before the request arrives here
    await waitFor(() => expect(answer).toBeDefined());
    answer?.();

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
  });
});
