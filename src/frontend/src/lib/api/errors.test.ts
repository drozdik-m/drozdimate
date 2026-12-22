import { describe, expect, it } from 'vitest';
import { ApiError, ForbiddenError, isForbidden, isServerAnswer, isServiceUnavailable, toApiError } from './errors';

describe('toApiError', () => {
  it('reads the status, title and trace id as the reference code', () => {
    const error = toApiError(new Response(null, { status: 500 }), {
      status: 500,
      title: 'An error occurred',
      detail: 'Secret stack trace',
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.title).toBe('An error occurred');
    expect(error.referenceCode).toBe('4bf92f3577b34da6a3ce929d0e0e4736');
    expect(Object.values(error)).not.toContain('Secret stack trace');
  });

  it('shows the trace id from the W3C id the server sends', () => {
    const error = toApiError(new Response(null, { status: 500 }), {
      traceId: '00-4b5aed5c047a996ceb6add811aef351d-2e41ff742c841a0b-03',
    });

    expect(error.referenceCode).toBe('4b5aed5c047a996ceb6add811aef351d');
  });

  it('reads an explicit code', () => {
    const error = toApiError(new Response(null, { status: 409 }), { code: 'UserEmailTaken' });

    expect(error.code).toBe('UserEmailTaken');
  });

  it('reads the code of a validation error from the code member, not from its messages', () => {
    const error = toApiError(new Response(null, { status: 400 }), {
      code: 'CsrfHeaderMissing',
      errors: { 'X-CSRF': ['State-changing requests need the X-CSRF: 1 header.'] },
    });

    expect(error.code).toBe('CsrfHeaderMissing');
  });

  it('does not guess a code from a message that looks like one', () => {
    const error = toApiError(new Response(null, { status: 400 }), {
      errors: { 'X-CSRF': ['CsrfHeaderMissing: State-changing requests need the X-CSRF: 1 header.'] },
    });

    expect(error.code).toBeUndefined();
  });

  it('reads the messages per field of a validation error', () => {
    const error = toApiError(new Response(null, { status: 400 }), {
      code: 'ProjectNameEmpty',
      errors: { Name: ['A project name cannot be empty.'], 'Data.Version': ['Required.', 'Must be a GUID.'] },
    });

    expect(error.errors).toEqual({
      Name: ['A project name cannot be empty.'],
      'Data.Version': ['Required.', 'Must be a GUID.'],
    });
  });

  it('has no field messages when the server sent none', () => {
    const error = toApiError(new Response(null, { status: 404 }), { status: 404 });

    expect(error.errors).toEqual({});
  });

  it('ignores field messages that are not lists of text', () => {
    const error = toApiError(new Response(null, { status: 400 }), {
      errors: { Name: 'not a list', Description: [42, '', 'Too long.'], Version: [], Other: null },
    });

    expect(error.errors).toEqual({ Description: ['Too long.'] });
  });

  it('accepts a body that is not problem details', () => {
    const error = toApiError(new Response(null, { status: 502 }), 'Bad gateway');

    expect(error.status).toBe(502);
    expect(error.code).toBeUndefined();
    expect(error.referenceCode).toBeUndefined();
  });
});

describe('isServiceUnavailable', () => {
  it.each([502, 503, 504])('is true for %i', (status) => {
    expect(isServiceUnavailable(new ApiError(status))).toBe(true);
  });

  it('is true for a network failure', () => {
    expect(isServiceUnavailable(new TypeError('Failed to fetch'))).toBe(true);
  });

  it.each([400, 403, 404, 500])('is false for %i', (status) => {
    expect(isServiceUnavailable(new ApiError(status))).toBe(false);
  });
});

describe('isServerAnswer', () => {
  it('is true for problem details of the server', () => {
    expect(isServerAnswer(new ApiError(500, { title: 'Error' }))).toBe(true);
  });

  it('is false for the error page of a proxy and for a network failure', () => {
    expect(isServerAnswer(new ApiError(500))).toBe(false);
    expect(isServerAnswer(new ApiError(502))).toBe(false);
    expect(isServerAnswer(new TypeError('Failed to fetch'))).toBe(false);
  });
});

describe('isForbidden', () => {
  it('is true for a role guard and for a 403 answer', () => {
    expect(isForbidden(new ForbiddenError())).toBe(true);
    expect(isForbidden(new ApiError(403))).toBe(true);
  });

  it('is false for other errors', () => {
    expect(isForbidden(new ApiError(404))).toBe(false);
    expect(isForbidden(new Error('x'))).toBe(false);
  });
});
