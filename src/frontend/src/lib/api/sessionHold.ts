import { ApiError } from './errors';
import { redirectToSignIn } from './signIn';

// Sign-in is a full-page navigation, which would throw away unsaved work. While a page holds the session,
// a 401 does not navigate: the page stays, says that the session has ended, and sends nothing until the same person is back.

/** The only address that is still asked while the session has ended */
export const currentUserPath = '/api/auth/me';

/**
 * - `active`: requests go out
 * - `ended`: nobody is signed in as far as this page knows
 * - `anotherPerson`: someone else is signed in; nothing may be sent or loaded in their name
 */
export type SessionStatus = 'active' | 'ended' | 'anotherPerson';

/** A request that failed, or was not sent, because the session has ended */
export class SessionEndedError extends ApiError {
  constructor() {
    super(401, { code: 'SessionEnded' });
    this.name = 'SessionEndedError';
  }
}

let holds: string[] = [];
let status: SessionStatus = 'active';
const listeners = new Set<() => void>();

function setStatus(next: SessionStatus) {
  if (next !== status) {
    status = next;
    listeners.forEach((listener) => listener());
  }
}

/** Calls `listener` whenever the status changes; returns how to stop */
export function subscribeToSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSessionStatus = (): SessionStatus => status;

export const isSessionUsable = (): boolean => status === 'active';

export const isSessionHeld = (): boolean => holds.length > 0;

/** The API client got a 401 during a hold */
export function reportSessionEnded(): void {
  setStatus('ended');
}

/**
 * Keeps the page when the session ends, for the person with `personId`. Returns how to release it.
 * Once nothing holds an ended session, there is nothing left to lose and sign-in starts as usual.
 */
export function holdSession(personId: string): () => void {
  holds = [...holds, personId];
  let released = false;

  return () => {
    if (released) {
      return;
    }
    released = true;
    const index = holds.indexOf(personId);
    holds = holds.filter((_, at) => at !== index);

    // A moment later, because an effect may release and hold again at once
    setTimeout(() => {
      if (!isSessionHeld() && !isSessionUsable()) {
        redirectToSignIn(window.location.pathname + window.location.search);
      }
    });
  };
}

/** Who is signed in now: their id, `null` for nobody. Throws when the server gives no clear answer */
async function signedInPerson(): Promise<string | null> {
  const response = await globalThis.fetch(window.location.origin + currentUserPath, { credentials: 'same-origin', cache: 'no-store' });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  const person = (await response.json()) as { id: string };
  return person.id;
}

/**
 * Asks who is signed in and sets the status. Resolves with the new status.
 * Rejects when the server cannot tell; the status stays as it was then.
 */
export async function checkSession(): Promise<SessionStatus> {
  const personId = await signedInPerson();
  if (personId === null) {
    setStatus('ended');
  } else {
    setStatus(holds.every((held) => held === personId) ? 'active' : 'anotherPerson');
  }
  return status;
}

/** Whether the person of the hold is still the one signed in; without a clear answer they are taken to be */
export async function verifyHeldPerson(): Promise<boolean> {
  try {
    return (await checkSession()) === 'active';
  } catch {
    return isSessionUsable();
  }
}

/** Forgets every hold, for tests */
export function resetSession(): void {
  holds = [];
  setStatus('active');
}
