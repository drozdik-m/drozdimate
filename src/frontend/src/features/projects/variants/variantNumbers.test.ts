import { describe, expect, it } from 'vitest';
import { rangeText } from '../estimation/effort';
import { plainSpaces } from '@/test/plainSpaces';
import { testProject } from '@/test/testProject';
import { defaultEstimation } from '../limits';
import { effortWithUnit } from '../summary/effortUnit';
import { boundary, exampleProject as example, item, risk } from './variantSamples';
import { keepEqual, numbersOfModules, numbersOfVariant, sharedEffortOf } from './variantNumbers';

describe('numbersOfModules', () => {
  it('adds up the modules of the example project, without the kept estimate of a branch', () => {
    const numbers = numbersOfModules(example);

    expect([...numbers].map(([id, { effort, workItemCount, riskCount }]) => [id, effort?.toFixed(1), workItemCount, riskCount])).toEqual([
      ['Sign-in', '20.0', 2, 1],
      ['Profile picture', '24.0', 2, 1],
      ['Single sign-on', '22.0', 1, 0],
    ]);
  });

  it('tells work without an estimate from an effort of 0', () => {
    const numbers = numbersOfModules({
      workItems: [item('A', null, null, 'M1'), item('B', null, null, 'M2'), item('C', null, [0, 0, 0], 'M2')],
      risks: [],
      boundaries: [],
    });

    expect(numbers.get('M1')).toMatchObject({ effort: null, notEstimatedCount: 1, workItemCount: 1 });
    expect(numbers.get('M2')).toMatchObject({ effort: 0, notEstimatedCount: 1, workItemCount: 2 });
  });

  it('counts risks by the module that applies, and boundaries by their own', () => {
    const numbers = numbersOfModules({
      workItems: [item('A', null, null, 'M1'), item('B', null, null)],
      risks: [risk('own, but follows', { moduleId: 'M2', workItemId: 'A' }), risk('own', { moduleId: 'M2', workItemId: 'B' }), risk('none')],
      boundaries: [boundary('1', 'M2'), boundary('2', 'M2'), boundary('3', null)],
    });

    expect(numbers.get('M1')).toMatchObject({ riskCount: 1, boundaryCount: 0 });
    expect(numbers.get('M2')).toMatchObject({ effort: null, workItemCount: 0, riskCount: 1, boundaryCount: 2 });
  });

  it('keeps the objects of modules whose numbers stay', () => {
    const before = numbersOfModules(example);
    const after = keepEqual(numbersOfModules({ ...example, workItems: [...example.workItems, item('Help', null, [1, 1, 1], 'Sign-in')] }), before);

    expect(after.get('Profile picture')).toBe(before.get('Profile picture'));
    expect(after.get('Sign-in')).toMatchObject({ workItemCount: 3 });
  });
});

describe('the Test Project', () => {
  const ofModules = numbersOfModules(testProject);

  // "Expected numbers" of 018 seed-modules.md
  it('has the numbers of each module', () => {
    const shown = testProject.modules.map(({ id }) => {
      const numbers = ofModules.get(id);
      return numbers && [numbers.workItemCount, numbers.notEstimatedCount, numbers.effort?.toFixed(1), numbers.riskCount, numbers.boundaryCount];
    });

    expect(shown).toEqual([
      [5, 1, '87.3', 1, 1],
      [5, 1, '99.3', 0, 1],
      [2, 0, '39.3', 1, 0],
      [2, 1, '19.3', 1, 1],
      [4, 3, '8.7', 1, 1],
      [3, 0, '62.0', 0, 0],
      [2, 0, '110.7', 0, 0],
      undefined,
    ]);
    expect(sharedEffortOf(testProject)?.toFixed(1)).toBe('2102.4');
  });

  it.each([
    ['Basic portal', ['2,141.7 MH', '1,847 to 2,437', '2,570.1 MH', '2,216 to 2,924', '280.6 MH', 8]],
    ['Portal with payments', ['2,390.4 MH', '2,060 to 2,721', '2,868.5 MH', '2,472 to 3,265', '361.1 MH', 10]],
    ['Complete portal', ['2,529.0 MH', '2,179 to 2,879', '3,034.9 MH', '2,614 to 3,455', '404.6 MH', 14]],
  ])('has the numbers of %s, which are those of its modules (SC-005)', (name, expected) => {
    const moduleIds = testProject.variants.find((variant) => variant.name === name)?.moduleIds ?? [];
    const { effort, withWarranty, reserve, notEstimatedCount } = numbersOfVariant(moduleIds, testProject, testProject.project);
    const range = (total: typeof effort) => total && rangeText(total.expected, total);

    const shown = (value: number | null | undefined) => typeof value === 'number' && plainSpaces(effortWithUnit('mh', value));

    expect([shown(effort?.expected), range(effort), shown(withWarranty?.expected), range(withWarranty), shown(reserve), notEstimatedCount]).toEqual(expected);
    const sum = moduleIds.reduce((total, id) => total + (ofModules.get(id)?.effort ?? 0), sharedEffortOf(testProject) ?? 0);
    expect(effort?.expected).toBeCloseTo(sum);
  });
});

describe('numbersOfVariant', () => {
  const project = { estimation: defaultEstimation, warranty: { percent: 20 } } as Parameters<typeof numbersOfVariant>[2];
  const shown = (moduleIds: readonly string[]) => {
    const { effort, withWarranty, reserve } = numbersOfVariant(moduleIds, example, project);
    const range = (total: typeof effort) => total && rangeText(total.expected, total);
    return [effort?.expected.toFixed(1), range(effort), withWarranty?.expected.toFixed(1), range(withWarranty), reserve?.toFixed(1)];
  };

  it.each([
    ['Basic user', ['Sign-in'], ['32.0', '27 to 37', '38.4', '33 to 44', '5.3']],
    ['Full user management', ['Sign-in', 'Profile picture'], ['56.0', '49 to 63', '67.2', '59 to 76', '10.2']],
    ['everything', ['Sign-in', 'Profile picture', 'Single sign-on'], ['78.0', '67 to 89', '93.6', '81 to 106', '11.1']],
  ])('matches the table of FR-033 for %s', (_name, moduleIds, expected) => {
    expect(shown(moduleIds)).toEqual(expected);
  });

  it('is the work in every variant plus that of its modules (SC-005)', () => {
    const shared = sharedEffortOf(example) ?? 0;
    const ofModules = numbersOfModules(example);
    expect(shared).toBeCloseTo(12);
    for (const moduleIds of [[], ['Sign-in'], ['Profile picture', 'Single sign-on']]) {
      const sum = moduleIds.reduce((total, id) => total + (ofModules.get(id)?.effort ?? 0), shared);
      expect(numbersOfVariant(moduleIds, example, project).effort?.expected).toBeCloseTo(sum);
    }
  });

  it('counts what is not estimated, and has no effort when nothing is', () => {
    const lists = { workItems: [item('A', null, null), item('B', null, [1, 1, 1], 'M1'), item('C', null, null, 'M1')], risks: [], boundaries: [] };
    expect(sharedEffortOf(lists)).toBeNull();
    expect(numbersOfVariant([], lists, project)).toEqual({ effort: null, withWarranty: null, reserve: null, notEstimatedCount: 1 });
    expect(numbersOfVariant(['M1'], lists, project)).toMatchObject({ effort: { expected: 1 }, reserve: null, notEstimatedCount: 2 });
  });
});
