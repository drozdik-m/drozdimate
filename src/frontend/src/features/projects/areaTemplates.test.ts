import { describe, expect, it } from 'vitest';
import { areaTemplates } from './areaTemplates';
import { areaDescriptionMaxLength, areaNameMaxLength, maxAreas } from './limits';

describe('areaTemplates', () => {
  it('offers Full Software Development, then Only Implementation', () => {
    expect(areaTemplates.map((template) => template.name)).toEqual(['Full Software Development', 'Only Implementation']);
  });

  it('holds the exact areas and shares of Full Software Development', () => {
    expect(areaTemplates[0]?.areas.map((area) => [area.name, area.targetWorkloadShare])).toEqual([
      ['Analysis', 15],
      ['Design', 10],
      ['Implementation', 55],
      ['Project management', 10],
      ['Delivery', 10],
      ['Others', 0],
    ]);
  });

  it('holds the exact areas and shares of Only Implementation', () => {
    expect(areaTemplates[1]?.areas.map((area) => [area.name, area.targetWorkloadShare])).toEqual([
      ['Implementation', 100],
      ['Others', 0],
    ]);
  });

  it('uses the same Implementation description in both templates and a different Others description', () => {
    const [full, only] = areaTemplates;
    const describe = (name: string) => (area: { name: string; description: string }) => area.name === name;

    expect(full?.areas.find(describe('Implementation'))?.description).toBe(
      "Building the solution: development, code review and the developers' own testing.",
    );
    expect(only?.areas.find(describe('Implementation'))?.description).toBe(full?.areas.find(describe('Implementation'))?.description);
    expect(full?.areas.find(describe('Others'))?.description).toBe('Work that fits none of the other areas.');
    expect(only?.areas.find(describe('Others'))?.description).toBe(
      'Everything else needed to finish the work: coordination, testing, deployment.',
    );
  });

  describe.each(areaTemplates)('$name', (template) => {
    it('totals exactly 100 %', () => {
      expect(template.areas.reduce((total, area) => total + area.targetWorkloadShare, 0)).toBe(100);
    });

    it('has unique names, ignoring letter case', () => {
      const names = template.areas.map((area) => area.name.toLocaleLowerCase());

      expect(new Set(names).size).toBe(names.length);
    });

    it('stays within the limits', () => {
      expect(template.areas.length).toBeGreaterThan(0);
      expect(template.areas.length).toBeLessThanOrEqual(maxAreas);
      for (const area of template.areas) {
        expect(area.name.trim()).toBe(area.name);
        expect(area.name.length).toBeLessThanOrEqual(areaNameMaxLength);
        expect(area.description.length).toBeLessThanOrEqual(areaDescriptionMaxLength);
        expect(Number.isInteger(area.targetWorkloadShare)).toBe(true);
      }
    });
  });
});
