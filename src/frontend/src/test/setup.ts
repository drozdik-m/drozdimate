import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { resetSession } from '@/lib/api/sessionHold';
import { setSignInNavigator } from '@/lib/api/signIn';
import { server } from './msw';

// A request without a handler fails the test, so no test silently depends on a real network
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

// jsdom cannot navigate, and a test must not start sign-in by accident; tests that check it pass their own
beforeEach(() => {
  setSignInNavigator(() => {});
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetSession();
});

afterAll(() => {
  server.close();
});
