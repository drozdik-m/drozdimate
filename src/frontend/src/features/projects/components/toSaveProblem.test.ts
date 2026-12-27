import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { toSaveProblem } from './toSaveProblem';

const fieldNames = ['name'];
const problemOf = (error: unknown) => toSaveProblem(error, fieldNames, 'It could not be saved.');

describe('toSaveProblem', () => {
  it.each(['ProjectChanged', 'ProjectDocumentChanged'])('says that someone saved first for %s', (code) => {
    expect(problemOf(new ApiError(409, { code }))).toEqual({ kind: 'changed' });
  });

  it('says that the project is gone', () => {
    expect(problemOf(new ApiError(404))).toEqual({ kind: 'gone' });
  });

  it.each([
    [409, 'ProjectDocumentsBusy', 'Others are changing the documents right now. Nothing was changed; try again.'],
    [400, 'ProjectDocumentLimitReached', 'A project can have at most 50 documents.'],
  ])('explains %i %s', (status, code, message) => {
    expect(problemOf(new ApiError(status, { code }))).toEqual({ kind: 'failed', message });
  });

  it('leaves a message about a field to the field', () => {
    const error = new ApiError(400, { code: 'ProjectDocumentNameTaken', errors: { Name: ['Taken.'] } });

    expect(problemOf(error)).toEqual({ kind: 'failed', message: 'It could not be saved.' });
  });

  it('says that the server could not be reached', () => {
    expect(problemOf(new TypeError('Failed to fetch'))).toEqual({
      kind: 'failed',
      message: 'The server could not be reached. Your changes are still here; try again.',
    });
  });
});
