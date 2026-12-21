import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { toFieldErrors } from './toFieldErrors';

const fields = ['name', 'description'] as const;

describe('toFieldErrors', () => {
  it('matches the last path segment to a field, ignoring case', () => {
    const error = new ApiError(400, {
      code: 'ProjectNameEmpty',
      errors: { 'Data.Name': ['A project name cannot be empty.'], DESCRIPTION: ['Too long.'] },
    });

    expect(toFieldErrors(error, fields)).toEqual({
      fields: { name: 'A project name cannot be empty.', description: 'Too long.' },
      form: undefined,
    });
  });

  it('keeps the first message of a field', () => {
    const error = new ApiError(400, { errors: { Name: ['First.', 'Second.'] } });

    expect(toFieldErrors(error, fields).fields.name).toBe('First.');
  });

  it('turns messages on unknown keys into the form message', () => {
    const error = new ApiError(400, { errors: { Version: ['Someone changed the project.'], Name: ['Empty.'] } });

    expect(toFieldErrors(error, fields)).toEqual({ fields: { name: 'Empty.' }, form: 'Someone changed the project.' });
  });

  it('gives a form message when the failure names no field', () => {
    const error = new ApiError(500, { code: 'Unexpected' });

    expect(toFieldErrors(error, fields)).toEqual({ fields: {}, form: 'Saving failed. Try again.' });
    expect(toFieldErrors(error, fields, { fallback: 'Creating failed.' }).form).toBe('Creating failed.');
  });
});
