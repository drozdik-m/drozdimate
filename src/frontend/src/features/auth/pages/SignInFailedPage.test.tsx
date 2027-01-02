import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { navigateTo } from '@/lib/navigateTo';
import { problem, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { signInFailureTexts, type SignInFailureReason } from '../signInFailure';

vi.mock('@/lib/navigateTo', () => ({ navigateTo: vi.fn() }));

describe('SignInFailedPage', () => {
  beforeEach(() => vi.mocked(navigateTo).mockReset());

  it.each(Object.entries(signInFailureTexts) as Array<[SignInFailureReason, string]>)(
    'explains the "%s" reason and offers both ways forward',
    async (reason, text) => {
      // No /me handler: any call to it would fail the test (FR-034)
      renderWithRouter(routeTree, { initialPath: `/sign-in-failed?reason=${reason}` });

      expect(await screen.findByRole('heading', { level: 1, name: 'Sign-in failed' })).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/api/auth/login?returnUrl=%2F');
      expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    },
  );

  it('treats an unknown reason as a provider error', async () => {
    renderWithRouter(routeTree, { initialPath: '/sign-in-failed?reason=nonsense' });

    expect(await screen.findByText('The sign-in service returned an error.')).toBeInTheDocument();
  });

  it('treats a missing reason as a provider error', async () => {
    renderWithRouter(routeTree, { initialPath: '/sign-in-failed' });

    expect(await screen.findByText('The sign-in service returned an error.')).toBeInTheDocument();
  });

  it('signs out to switch accounts', async () => {
    server.use(http.post('*/api/auth/logout', () => HttpResponse.json({ signOutUrl: 'https://idp.test/logout' })));
    renderWithRouter(routeTree, { initialPath: '/sign-in-failed?reason=email-taken' });

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith('https://idp.test/logout'));
  });

  it('says so when sign-out fails', async () => {
    server.use(http.post('*/api/auth/logout', () => problem(503)));
    renderWithRouter(routeTree, { initialPath: '/sign-in-failed?reason=cancelled' });

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-out failed. Try again.');
  });
});
