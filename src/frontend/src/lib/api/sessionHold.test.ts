import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { anonymousUser, currentUser, defaultCurrentUser, problem, server } from '@/test/msw';
import { checkSession, getSessionStatus, holdSession, reportSessionEnded, subscribeToSession, verifyHeldPerson } from './sessionHold';
import { setSignInNavigator } from './signIn';

const personId = defaultCurrentUser.id;
const afterTimers = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('session hold', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    navigate.mockReset();
    setSignInNavigator(navigate);
  });

  it('continues for the same person', async () => {
    holdSession(personId);
    reportSessionEnded();
    server.use(currentUser());

    await expect(checkSession()).resolves.toBe('active');
  });

  it('stays ended while nobody is signed in', async () => {
    holdSession(personId);
    reportSessionEnded();
    server.use(anonymousUser());

    await expect(checkSession()).resolves.toBe('ended');
  });

  it('does not continue for another person', async () => {
    holdSession(personId);
    reportSessionEnded();
    server.use(currentUser({ id: '0193f0a8-0000-7000-8000-000000000002' }));

    await expect(checkSession()).resolves.toBe('anotherPerson');
  });

  it('changes nothing when the server cannot tell', async () => {
    holdSession(personId);
    reportSessionEnded();
    server.use(http.get('*/api/auth/me', () => problem(503)));

    await expect(checkSession()).rejects.toMatchObject({ status: 503 });
    expect(getSessionStatus()).toBe('ended');
    await expect(verifyHeldPerson()).resolves.toBe(false);
  });

  it('tells its listeners about every change until they stop', async () => {
    const listener = vi.fn();
    const stop = subscribeToSession(listener);
    holdSession(personId);
    server.use(http.get('*/api/auth/me', () => HttpResponse.json(defaultCurrentUser)));

    reportSessionEnded();
    reportSessionEnded();
    expect(listener).toHaveBeenCalledTimes(1);
    await checkSession();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    reportSessionEnded();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('starts sign-in once the last hold of an ended session is released', async () => {
    const first = holdSession(personId);
    const second = holdSession(personId);
    reportSessionEnded();

    first();
    first();
    await afterTimers();
    expect(navigate).not.toHaveBeenCalled();

    second();
    await afterTimers();
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('stays when a hold is released and taken again at once', async () => {
    const release = holdSession(personId);
    reportSessionEnded();

    release();
    holdSession(personId);
    await afterTimers();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('starts no sign-in when an active session is released', async () => {
    holdSession(personId)();
    await afterTimers();

    expect(navigate).not.toHaveBeenCalled();
  });
});
