import { describe, expect, it } from 'vitest';
import { allExportParts, exportGroups, exportGroupsWithVariants, exportParts, partsFromText, partsToText, presetParts, type ExportPartId } from './exportParts';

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

describe('the parts of a project with a variant', () => {
  it('have one more detail of Boundaries, after the other one', () => {
    const added = allExportParts.filter((part) => !exportParts.includes(part));

    expect(added).toMatchObject([{ id: 'left-out-modules', name: 'Modules not included', detailOf: 'boundaries', isForClient: true }]);
    expect(added[0].isInternal).toBeUndefined();
    expect(exportGroupsWithVariants.map(({ parts }) => parts.length)).toEqual([6, 3, 2, 4]);
    expect(exportGroupsWithVariants[3].parts.map(({ id }) => id)).toEqual(['boundaries', 'boundary-details', 'left-out-modules', 'documents']);
  });
});

describe('the presets', () => {
  it('have the final number, the boundaries and the modules that are left out for a client', () => {
    expect([...presetParts.client]).toEqual(['final-numbers', 'boundaries', 'left-out-modules']);
  });

  it('have everything for a developer', () => {
    expect(presetParts.developer.size).toBe(15);
  });

  it('never have an internal part for a client', () => {
    expect(allExportParts.filter(({ isInternal, isForClient }) => isInternal && isForClient)).toEqual([]);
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
    ['left-out-modules,final-numbers', ['final-numbers']],
    ['left-out-modules,boundaries', ['boundaries', 'left-out-modules']],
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
