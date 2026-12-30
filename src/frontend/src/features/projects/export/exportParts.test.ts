import { describe, expect, it } from 'vitest';
import { exportGroups, exportParts, partsFromText, partsToText, presetParts, type ExportPartId } from './exportParts';

describe('the parts', () => {
  it('stand in the order of FR-004 with their details and tags', () => {
    expect(exportGroups.map(({ name, parts }) => [name, ...parts.map((part) => `${part.detailOf ? '↳ ' : ''}${part.name}${part.isInternal ? ' [Internal]' : ''}`)])).toEqual([
      ['Numbers', 'Final number', '↳ Warranty split [Internal]', 'If risks happen [Internal]', 'Effort by area [Internal]', '↳ Ranges and targets [Internal]', 'To do before you send it [Internal]'],
      ['Work', 'Work items', '↳ Descriptions and ranges [Internal]', 'Widest estimates [Internal]'],
      ['Risks', 'Risk overview [Internal]', 'Risk list [Internal]'],
      ['Background', 'Boundaries', '↳ Descriptions and sources', 'Documents'],
    ]);
  });

  it('name a detail directly below its part', () => {
    const details = exportParts.filter(({ detailOf }) => detailOf !== undefined);

    expect(details.map(({ id, detailOf }) => [id, detailOf])).toEqual([
      ['warranty-split', 'final-numbers'],
      ['ranges-and-targets', 'effort-by-area'],
      ['work-item-details', 'work-items'],
      ['boundary-details', 'boundaries'],
    ]);
    for (const { id, detailOf } of details) {
      expect(exportParts[exportParts.findIndex((part) => part.id === id) - 1].id).toBe(detailOf);
    }
  });
});

describe('the presets', () => {
  it('have the final number and the boundaries for a client', () => {
    expect([...presetParts.client]).toEqual(['final-numbers', 'boundaries']);
  });

  it('have everything for a developer', () => {
    expect(presetParts.developer.size).toBe(14);
  });

  it('never have an internal part for a client', () => {
    expect(exportParts.filter(({ isInternal, isForClient }) => isInternal && isForClient)).toEqual([]);
  });
});

describe('the parts of an address', () => {
  it.each([
    ['final-numbers,boundaries', ['final-numbers', 'boundaries']],
    ['boundaries,final-numbers,boundaries', ['final-numbers', 'boundaries']],
    ['boundaries,something,,constructor', ['boundaries']],
    // A detail alone would add to a part that is not there
    ['boundary-details', []],
    ['boundary-details,boundaries', ['boundaries', 'boundary-details']],
    ['', []],
  ])('are read from "%s"', (text, expected) => {
    expect([...partsFromText(text)]).toEqual(expected);
  });

  it('are the same after writing and reading them', () => {
    const parts = new Set<ExportPartId>(['documents', 'final-numbers']);

    expect(partsToText(parts)).toBe('final-numbers,documents');
    expect(partsFromText(partsToText(presetParts.developer))).toEqual(presetParts.developer);
  });
});
