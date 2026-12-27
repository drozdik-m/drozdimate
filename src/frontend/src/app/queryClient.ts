import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';

const maxRetries = 2;

/**
 * Retries a failed request unless the server rejected the request itself:
 * a 4xx answer stays the same however often it is sent.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }

  return failureCount < maxRetries;
}

/** Creates the application's query cache */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry },
      // By default a change waits, without a word, while the browser is offline, and goes out whenever the connection returns.
      // Sent at once it fails, so the person sees the reason and decides about another try.
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
