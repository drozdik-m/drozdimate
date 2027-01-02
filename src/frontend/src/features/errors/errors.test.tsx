import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute, createRoute } from '@tanstack/react-router';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { setSignInNavigator } from '@/lib/api/signIn';
import { anonymousUser, currentUser, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';

describe('error pages', () => {
  it('shows "Page not found" for an unknown address to a signed-in person', async () => {
    server.use(currentUser());

    renderWithRouter(routeTree, { initialPath: '/no/such/page' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to home page' })).toHaveAttribute('href', '/');
  });

  it('sends an anonymous visitor at an unknown address to sign-in instead', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    server.use(anonymousUser());

    renderWithRouter(routeTree, { initialPath: '/no/such/page' });

    await waitFor(() => expect(navigate).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2Fno%2Fsuch%2Fpage'));
    expect(screen.queryByRole('heading', { name: 'Page not found' })).not.toBeInTheDocument();
  });

  it('shows the reference code of a server failure and no technical detail', async () => {
    server.use(
      http.get('*/api/auth/me', () =>
        problem(500, { detail: 'NullReferenceException at Handler.cs:42', traceId: '00-4b5aed5c047a996ceb6add811aef351d-2e41ff742c841a0b-03' }),
      ),
    );

    renderWithRouter(routeTree, { initialPath: '/' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByText('4b5aed5c047a996ceb6add811aef351d')).toBeInTheDocument();
    expect(screen.queryByText(/NullReferenceException/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to home page' })).toBeInTheDocument();
  });

  it('loads the page again on "Try again" without reloading it', async () => {
    let calls = 0;
    server.use(
      http.get('*/api/auth/me', () => (++calls === 1 ? problem(500) : HttpResponse.json({ id: '1', email: 'jana@drozdimate.test', displayName: 'Jana', roles: ['user'] }))),
      projectList(),
    );
    renderWithRouter(routeTree, { initialPath: '/' });

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  });

  it.each([
    ['a 503 answer', () => problem(503)],
    ['a 502 answer', () => problem(502)],
    ['a network failure', () => HttpResponse.error()],
  ])('shows "Service unavailable" for %s', async (_case, answer) => {
    server.use(http.get('*/api/auth/me', answer));

    renderWithRouter(routeTree, { initialPath: '/' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Service unavailable' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('keeps a failing section inside its part of the page', async () => {
    const Broken = () => {
      throw new Error('render failed');
    };
    const root = createRootRoute({ staticData: { breadcrumb: 'none' } });
    const page = createRoute({
      getParentRoute: () => root,
      path: '/',
      staticData: { breadcrumb: 'none' },
      component: () => (
        <main>
          <h1>Page</h1>
          <SectionBoundary message="The chart could not be shown.">
            <Broken />
          </SectionBoundary>
          <p>The rest of the page</p>
        </main>
      ),
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    renderWithRouter(root.addChildren([page]), { initialPath: '/' });

    expect(await screen.findByText('The chart could not be shown.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Page' })).toBeInTheDocument();
    expect(screen.getByText('The rest of the page')).toBeInTheDocument();
  });
});
