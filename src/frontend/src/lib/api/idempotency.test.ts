import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { createIdempotencyKey, OutcomeUnknownError, repeatUntilAnswered } from './idempotency';

describe('createIdempotencyKey', () => {
  it('makes a new UUID each time', () => {
    const key = createIdempotencyKey();

    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(createIdempotencyKey()).not.toBe(key);
  });
});

describe('repeatUntilAnswered', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each([
    ['no answer', new TypeError('Failed to fetch')],
    ['a 500', new ApiError(500)],
    ['a 503', new ApiError(503)],
  ])('repeats after 1 second and 3 more after %s', async (_, failure) => {
    const send = vi.fn().mockRejectedValueOnce(failure).mockRejectedValueOnce(failure).mockResolvedValue('stored');
    const result = repeatUntilAnswered(send);

    await vi.advanceTimersByTimeAsync(999);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3000);

    await expect(result).resolves.toBe('stored');
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('reports the outcome as unknown after the last repeat', async () => {
    const failure = new ApiError(502);
    const send = vi.fn().mockRejectedValue(failure);
    const result = expect(repeatUntilAnswered(send)).rejects.toMatchObject({ name: 'OutcomeUnknownError', cause: failure });

    await vi.runAllTimersAsync();

    await result;
    expect(send).toHaveBeenCalledTimes(3);
    expect(new OutcomeUnknownError(failure)).toBeInstanceOf(Error);
  });

  it.each([400, 401, 404, 409])('never repeats a %d', async (status) => {
    const send = vi.fn().mockRejectedValue(new ApiError(status));

    await expect(repeatUntilAnswered(send)).rejects.toMatchObject({ status });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
