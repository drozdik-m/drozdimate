import type { AnyFieldApi, AnyFormApi } from '@tanstack/react-form';

/** The text of the first error, whether a plain string or a Standard Schema issue such as Zod's */
export function firstErrorMessage(errors: readonly unknown[]): string | undefined {
  for (const error of errors) {
    if (typeof error === 'string' && error) {
      return error;
    }
    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
      return error.message;
    }
  }

  return undefined;
}

/**
 * The message a field shows: client errors once the person has left the field or tried to submit,
 * so the first keystroke is not met with an error; server errors at once.
 */
export function visibleFieldError(field: AnyFieldApi): string | undefined {
  const { meta } = field.state;
  const serverError = firstErrorMessage([meta.errorMap.onServer]);
  if (serverError) {
    return serverError;
  }

  const shown = meta.isBlurred || field.form.state.submissionAttempts > 0;
  return shown ? firstErrorMessage(meta.errors) : undefined;
}

/** A server error belongs to the value it was about, so it goes when the person changes the value */
export function clearServerError(field: AnyFieldApi) {
  if (field.state.meta.errorMap.onServer !== undefined) {
    field.setMeta((meta) => ({ ...meta, errorMap: { ...meta.errorMap, onServer: undefined } }));
  }
}

/** Shows server messages on their fields; each one stays until its field changes */
export function setServerFieldErrors(form: AnyFormApi, fields: Readonly<Partial<Record<string, string>>>) {
  for (const [name, message] of Object.entries(fields)) {
    if (message) {
      form.setFieldMeta(name, (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onServer: message } }));
    }
  }
}
