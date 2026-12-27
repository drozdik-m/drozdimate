import { describe, expect, it } from 'vitest';
import type { Boundary, ProjectDocumentListItem } from '../api';
import { hasUnknownSource, sourcesIn } from './boundarySources';

const document = (id: string, state: ProjectDocumentListItem['state']) => ({ id, name: `Name of ${id}`, state }) as ProjectDocumentListItem;
const boundary = (sourceDocumentId: string | null) => ({ id: 'one', sourceDocumentId }) as Boundary;
const documents = [document('brief', 'current'), document('notes', 'outdated')];

describe('sourcesIn', () => {
  it('finds the name and the state', () => {
    const sourceOf = sourcesIn(documents);

    expect(sourceOf('brief')).toEqual({ documentId: 'brief', name: 'Name of brief', outdated: false });
    expect(sourceOf('notes')).toEqual({ documentId: 'notes', name: 'Name of notes', outdated: true });
    expect(sourceOf(null)).toBeUndefined();
  });

  it.each([
    ['the list is not loaded', undefined],
    ['the document is not in the list', documents],
  ])('has no name when %s', (_, list) => {
    expect(sourcesIn(list)('other')).toEqual({ documentId: 'other', outdated: false });
  });

  it('gives every row the same object', () => {
    const sourceOf = sourcesIn(documents);

    expect(sourceOf('brief')).toBe(sourceOf('brief'));
    expect(sourceOf('other')).toBe(sourceOf('other'));
  });
});

describe('hasUnknownSource', () => {
  it.each([
    [[null, 'brief'], false],
    [['brief', 'other'], true],
    [[], false],
  ])('sources %j: %s', (sources, expected) => {
    expect(hasUnknownSource(sources.map(boundary), documents)).toBe(expected);
  });
});
