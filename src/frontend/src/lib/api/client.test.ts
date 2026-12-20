import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { problem, server } from '@/test/msw';
import { api } from './client';
import { ApiError } from './errors';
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

    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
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
