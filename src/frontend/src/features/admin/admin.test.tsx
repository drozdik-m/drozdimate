import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { currentUser, problem, projectList, server } from '@/test/msw';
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
