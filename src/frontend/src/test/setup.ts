import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { resetSession } from '@/lib/api/sessionHold';
import { setSignInNavigator } from '@/lib/api/signIn';
import { server } from './msw';

// With a worker on every core, the first render of a page alone can take longer than the default second.
// Waiting ends as soon as the condition holds, so only a failing test gets slower. Keep it below `testTimeout` in vitest.config.ts
configure({ asyncUtilTimeout: 4000 });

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
