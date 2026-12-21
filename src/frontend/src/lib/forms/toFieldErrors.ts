import type { ApiError } from '@/lib/api/errors';

export interface ServerFormErrors<Field extends string> {
  /** One message per form field the server complained about */
  fields: Partial<Record<Field, string>>;
  /** A message for the whole form: errors on unknown keys, or a failure with no field errors */
  form?: string;
}

const fallbackMessage = 'Saving failed. Try again.';

/**
 * Turns a problem-details answer into form errors (research R-12).
 * A key's last path segment is matched to a field name case-insensitively, so `Data.Name` and `name` both reach `name`.
 * Messages under other keys, and failures without field messages, become the form message.
 */
export function toFieldErrors<Field extends string>(
  error: ApiError,
  fieldNames: readonly Field[],
  options: { fallback?: string } = {},
): ServerFormErrors<Field> {
  const byLowerName = new Map(fieldNames.map((name) => [name.toLowerCase(), name]));
  const fields: Partial<Record<Field, string>> = {};
  const unmatched: string[] = [];

  for (const [key, messages] of Object.entries(error.errors)) {
    const segment = (key.split('.').pop() ?? '').toLowerCase();
    const field = byLowerName.get(segment);
    const message = messages[0];
    if (!message) {
      continue;
    }

    if (field && fields[field] === undefined) {
      fields[field] = message;
    } else if (!field) {
      unmatched.push(message);
    }
  }

  const hasFieldErrors = Object.keys(fields).length > 0;
  const form = unmatched[0] ?? (hasFieldErrors ? undefined : (options.fallback ?? fallbackMessage));

  return { fields, form };
}
