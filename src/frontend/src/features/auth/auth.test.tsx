import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { setSignInNavigator } from '@/lib/api/signIn';
import { navigateTo } from '@/lib/navigateTo';
import { anonymousUser, currentUser, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';

vi.mock('@/lib/navigateTo', () => ({ navigateTo: vi.fn() }));

describe('signed-in area', () => {
  const navigateToSignIn = vi.fn();

  beforeEach(() => {
    navigateToSignIn.mockReset();
    vi.mocked(navigateTo).mockReset();
    setSignInNavigator(navigateToSignIn);
  });

  afterEach(() => window.history.replaceState(null, '', '/'));

  it('sends an anonymous visitor to sign-in once, with the return address', async () => {
    server.use(anonymousUser());

    renderWithRouter(routeTree, { initialPath: '/?tab=roles' });

    await vi.waitFor(() => expect(navigateToSignIn).toHaveBeenCalled());
    expect(navigateToSignIn).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2F%3Ftab%3Droles');
    expect(screen.queryByRole('heading', { name: 'Projects' })).not.toBeInTheDocument();
  });

  it('sends the visitor to sign-in when their record is gone', async () => {
    server.use(http.get('*/api/auth/me', () => problem(404)));

    renderWithRouter(routeTree, { initialPath: '/' });

    await vi.waitFor(() => expect(navigateToSignIn).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2F'));
  });

  it('shows the projects home page to a signed-in person, with their name in the header', async () => {
    server.use(currentUser({ displayName: 'Jana Nováková', email: 'jana@drozdimate.test', roles: ['user', 'admin'] }), projectList());

    renderWithRouter(routeTree);

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Jana Nováková');
    expect(navigateToSignIn).not.toHaveBeenCalled();
  });

  it('shows the e-mail in the header when there is no display name', async () => {
    server.use(currentUser({ displayName: null, email: 'nameless@drozdimate.test' }), projectList());

    renderWithRouter(routeTree);

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('nameless@drozdimate.test');
  });

  it('signs out with the CSRF header and goes to the provider', async () => {
    let csrf: string | null = null;
    server.use(
      currentUser(),
      projectList(),
      http.post('*/api/auth/logout', ({ request }) => {
        csrf = request.headers.get('X-CSRF');
        return HttpResponse.json({ signOutUrl: 'https://idp.test/logout?client_id=drozdimate-web' });
      }),
    );
    renderWithRouter(routeTree);

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    await vi.waitFor(() => expect(navigateTo).toHaveBeenCalledWith('https://idp.test/logout?client_id=drozdimate-web'));
    expect(csrf).toBe('1');
  });

  it('says so when sign-out fails', async () => {
    server.use(
      currentUser(),
      projectList(),
      http.post('*/api/auth/logout', () => problem(500, { traceId: 'abc' })),
    );
    renderWithRouter(routeTree);

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-out failed. Try again.');
    expect(navigateTo).not.toHaveBeenCalled();
  });
});
