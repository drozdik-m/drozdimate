import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { shouldRetry } from './queryClient';

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409])('never retries a %i answer', (status) => {
    expect(shouldRetry(0, new ApiError(status))).toBe(false);
  });

  it('retries a server failure and a network failure twice', () => {
    expect(shouldRetry(0, new ApiError(503))).toBe(true);
    expect(shouldRetry(1, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetry(2, new ApiError(500))).toBe(false);
  });
});
