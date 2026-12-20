import createClient, { type Middleware } from 'openapi-fetch';
import { toApiError } from './errors';
import type { paths } from './schema';
import { redirectToSignIn } from './signIn';

/** The header the server requires on state-changing requests (CSRF protection) */
export const csrfHeader = { name: 'X-CSRF', value: '1' } as const;

// Resolves after the browser has left the page: the request never settles, so no error page flashes
const untilNavigation = () => new Promise<never>(() => {});

const errorMiddleware: Middleware = {
  onRequest({ request }) {
    request.headers.set(csrfHeader.name, csrfHeader.value);
    return request;
  },

  async onResponse({ response }) {
    if (response.ok) {
      return response;
    }

    // No session: sign in and come back here. The navigation starts once however many requests fail.
    if (response.status === 401) {
      redirectToSignIn(window.location.pathname + window.location.search);
      return untilNavigation();
    }

    const body: unknown = await response
      .clone()
      .json()
      .catch(() => undefined);

    throw toApiError(response, body);
  },
};

/**
 * The single API client. Failed calls throw `ApiError`, a network failure throws `TypeError`.
 * Requests send the session cookie, which only the same origin may read.
 */
export const api = createClient<paths>({
  // An absolute base: relative URLs do not resolve in Node's fetch, which tests run on
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  // Looked up per call rather than stored at import, so a fetch patched later (by tests' MSW) is used
  fetch: (request) => globalThis.fetch(request),
});

api.use(errorMiddleware);
