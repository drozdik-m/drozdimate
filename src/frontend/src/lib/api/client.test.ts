import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { anonymousUser, currentUser, defaultCurrentUser, problem, server } from '@/test/msw';
import { api } from './client';
import { ApiError } from './errors';
import { checkSession, getSessionStatus, holdSession } from './sessionHold';
import { setSignInNavigator } from './signIn';

// The generated schema has no paths yet, so these calls go through the untyped request method
const get = (path: string) => api.request('get', path as never);
const post = (path: string) => api.request('post', path as never);

describe('api client', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    navigate.mockReset();
    setSignInNavigator(navigate);
    window.history.replaceState(null, '', '/x?y=1');
  });

  afterEach(() => window.history.replaceState(null, '', '/'));

  it('sends the CSRF header and the session cookie', async () => {
    let csrf: string | null = null;
    let credentials: RequestCredentials | undefined;
    server.use(
      http.post('*/api/probe', ({ request }) => {
        csrf = request.headers.get('X-CSRF');
        credentials = request.credentials;
        return HttpResponse.json({ ok: true });
      }),
    );

    await post('/api/probe');

    expect(csrf).toBe('1');
    expect(credentials).toBe('same-origin');
  });

  it('starts one sign-in navigation for two parallel 401 answers', async () => {
    server.use(http.get('*/api/probe', () => problem(401)));

    void get('/api/probe');
    void get('/api/probe');

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    // Give the second response time to arrive before counting
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2Fx%3Fy%3D1');
  });

  it('turns a 403 answer into an ApiError with the reference code', async () => {
    server.use(http.get('*/api/probe', () => problem(403, { traceId: 'abc123' })));

    const error: unknown = await get('/api/probe').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 403, referenceCode: 'abc123' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('turns an answer without a body into an ApiError', async () => {
    server.use(http.get('*/api/probe', () => new HttpResponse(null, { status: 503 })));

    await expect(get('/api/probe')).rejects.toMatchObject({ status: 503 });
  });
});

describe('api client while the page holds the session', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    navigate.mockReset();
    setSignInNavigator(navigate);
    holdSession(defaultCurrentUser.id);
  });

  it('fails a call that gets a 401 instead of leaving the page', async () => {
    server.use(http.get('*/api/probe', () => problem(401)));

    await expect(get('/api/probe')).rejects.toMatchObject({ name: 'SessionEndedError', status: 401 });
    expect(getSessionStatus()).toBe('ended');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends nothing but the question who is signed in until the same person is back', async () => {
    const probe = vi.fn(() => problem(401));
    server.use(http.get('*/api/probe', probe), anonymousUser());
    await get('/api/probe').catch(() => undefined);

    await expect(get('/api/probe')).rejects.toMatchObject({ name: 'SessionEndedError' });
    await expect(get('/api/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(probe).toHaveBeenCalledTimes(1);

    server.use(
      currentUser(),
      http.get('*/api/probe', () => HttpResponse.json({ ok: true })),
    );
    await checkSession();
    await expect(get('/api/probe')).resolves.toMatchObject({ data: { ok: true } });
  });

  it.each([403, 404])('checks who is signed in before a %d reaches the page', async (status) => {
    server.use(http.get('*/api/probe', () => problem(status)), currentUser({ id: '0193f0a8-0000-7000-8000-000000000002' }));

    await expect(get('/api/probe')).rejects.toMatchObject({ name: 'SessionEndedError' });
    expect(getSessionStatus()).toBe('anotherPerson');
  });

  it('passes a 404 on for the same person', async () => {
    server.use(http.get('*/api/probe', () => problem(404)), currentUser());

    await expect(get('/api/probe')).rejects.toMatchObject({ name: 'ApiError', status: 404 });
  });
});
