import { ApiError } from '@/lib/api/errors';

// What the requests of the change queues share

/** The key of one action, which every repeat of it sends again */
export const idempotencyHeader = (key: string) => ({ 'Idempotency-Key': key });

/** The body of an answer; a failed one has thrown in the client already */
export function bodyOf<T>({ data, response }: { data?: T; response: Response }): T {
  if (data === undefined) {
    throw new ApiError(response.status);
  }
  return data;
}
