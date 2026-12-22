import { ApiError } from './errors';

/** The header that lets the server recognise a repeated change */
export const idempotencyKeyHeader = 'Idempotency-Key';

/** A key for one action of the person. Every repeat of that action sends the same key with the same content */
export const createIdempotencyKey = (): string => crypto.randomUUID();

/**
 * Nobody knows whether the change was stored: no answer came, or only server errors, also after repeats.
 * Sending it again needs the same key and the same content.
 */
export class OutcomeUnknownError extends Error {
  /** The last failure */
  readonly cause: unknown;

  constructor(cause: unknown) {
    super('The server gave no clear answer, so the change may or may not be stored.');
    this.cause = cause;
    this.name = 'OutcomeUnknownError';
  }
}

/** How long to wait before each repeat, in milliseconds */
export const repeatDelays: readonly number[] = [1000, 3000];

/** No answer at all, or a 5xx, which can follow a completed save */
function isOutcomeUnknown(error: unknown): boolean {
  // fetch rejects with a TypeError when the network fails
  return error instanceof TypeError || (error instanceof ApiError && error.status >= 500);
}

/**
 * Sends a change and repeats it while its outcome is unknown. `send` must use one idempotency key for all its calls.
 * A 4xx is a decision of the server and is never repeated. Throws `OutcomeUnknownError` once the repeats are used up.
 */
export async function repeatUntilAnswered<T>(send: () => Promise<T>, delays: readonly number[] = repeatDelays): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      if (!isOutcomeUnknown(error)) {
        throw error;
      }
      if (attempt >= delays.length) {
        throw new OutcomeUnknownError(error);
      }
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}
