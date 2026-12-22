import createClient, { type Middleware } from 'openapi-fetch';
import { toApiError } from './errors';
import type { paths } from './schema';
import { currentUserPath, isSessionHeld, isSessionUsable, reportSessionEnded, SessionEndedError, verifyHeldPerson } from './sessionHold';
import { redirectToSignIn } from './signIn';

/** The header the server requires on state-changing requests (CSRF protection) */
export const csrfHeader = { name: 'X-CSRF', value: '1' } as const;

// Resolves after the browser has left the page: the request never settles, so no error page flashes
const untilNavigation = () => new Promise<never>(() => {});

const errorMiddleware: Middleware = {
  onRequest({ request }) {
    // The session of a held page has ended: nothing is sent until the same person is confirmed
    if (!isSessionUsable() && new URL(request.url).pathname !== currentUserPath) {
      throw new SessionEndedError();
    }
    request.headers.set(csrfHeader.name, csrfHeader.value);
    return request;
  },

  async onResponse({ response }) {
    if (response.ok) {
      return response;
    }

    // No session: sign in and come back here. The navigation starts once however many requests fail.
    // A page with something to lose stays instead, and says so
    if (response.status === 401) {
      if (isSessionHeld()) {
        reportSessionEnded();
        throw new SessionEndedError();
      }
      redirectToSignIn(window.location.pathname + window.location.search);
      return untilNavigation();
    }

    // On a held page, these may mean that another person signed in meanwhile
    if ((response.status === 403 || response.status === 404) && isSessionHeld() && !(await verifyHeldPerson())) {
      throw new SessionEndedError();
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
