import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { createQueryClient, shouldRetry } from './queryClient';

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

describe('a change while the browser is offline', () => {
  afterEach(() => onlineManager.setOnline(true));

  it('is sent at once and fails, instead of waiting for the connection', async () => {
    onlineManager.setOnline(false);
    const send = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const queryClient = createQueryClient();
    const mutation = queryClient.getMutationCache().build(queryClient, queryClient.defaultMutationOptions({ mutationFn: send }));

    await expect(mutation.execute(undefined)).rejects.toThrow('Failed to fetch');

    expect(send).toHaveBeenCalledOnce();
  });
});
