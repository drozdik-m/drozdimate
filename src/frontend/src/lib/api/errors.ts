/**
 * A failed API call, read from the server's RFC 9457 problem details.
 * It never carries `detail` or exception text: pages show only what is safe for everyone.
 */
export class ApiError extends Error {
  readonly status: number;
  /** The stable error code, for example `CsrfHeaderMissing`, when the server sent one */
  readonly code?: string;
  readonly title?: string;
  /** The server's `traceId`; the same value appears in the server logs */
  readonly referenceCode?: string;

  constructor(status: number, details: { code?: string; title?: string; referenceCode?: string } = {}) {
    super(`The API answered ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = details.code;
    this.title = details.title;
    this.referenceCode = details.referenceCode;
  }
}

/** Thrown by a route guard when the person's roles do not allow the page */
export class ForbiddenError extends Error {
  constructor(message = 'Your account is not allowed to open this page.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/** True when the server or the network is down, as opposed to the request being wrong */
export function isServiceUnavailable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 502 || error.status === 503 || error.status === 504;
  }

  // fetch rejects with a TypeError when the network fails
  return error instanceof TypeError;
}

/** True when the error means "not allowed": a role guard or a 403 answer */
export function isForbidden(error: unknown): boolean {
  return error instanceof ForbiddenError || (error instanceof ApiError && error.status === 403);
}

/**
 * Builds an `ApiError` from a failed response and its parsed body.
 * The body may be anything; only known problem details fields are read.
 */
export function toApiError(response: Response, body: unknown): ApiError {
  const problem = isRecord(body) ? body : {};

  return new ApiError(response.status, {
    code: readString(problem.code),
    title: readString(problem.title),
    referenceCode: toReferenceCode(readString(problem.traceId)),
  });
}

// `00-<32 hex trace id>-<16 hex span id>-<2 hex flags>`
const traceParent = /^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/;

/**
 * The server sends the W3C id of the request; the trace id inside it is what the log and the Aspire dashboard show.
 * Anything else is passed through unchanged.
 */
function toReferenceCode(traceId: string | undefined): string | undefined {
  return traceId?.match(traceParent)?.[1] ?? traceId;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
