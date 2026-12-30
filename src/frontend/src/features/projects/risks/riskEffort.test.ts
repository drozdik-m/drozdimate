import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { risk } from '@/test/risksServer';
import { expectedText } from '../estimation/effort';
import { aboutText, effortOfRisk, matrixImpactText, reserveOf } from './riskEffort';
import { levelOf, type RiskRating } from './riskScales';

describe('aboutText', () => {
  it.each([
    [0, 'about 0.0 MH'],
    [0.25, 'about 0.3 MH'],
    [7.59, 'about 7.6 MH'],
    [9.94, 'about 9.9 MH'],
    [9.96, 'about 10 MH'],
    [25.29, 'about 25 MH'],
    [252.9, 'about 253 MH'],
    [1_250, 'about 1,250 MH'],
    [10_632.4, 'about 10,632 MH'],
  ])('shows %d as "%s"', (effort, text) => {
    expect(plainSpaces(aboutText(effort))).toBe(text);
  });

  it.each([
    [7.59, '0.9 MD'],
    // 9.95 MD, which is shown without decimals
    [79.6, '10 MD'],
    [252.9, '32 MD'],
  ])('shows %d as "%s" in man-days, without "about"', (effort, text) => {
    expect(plainSpaces(matrixImpactText(effort, 'md'))).toBe(text);
  });
});

const rated = (likelihood: RiskRating['likelihood'], impact: RiskRating['impact']): RiskRating => ({ likelihood, impact });
const nothingEstimated = null;

describe('effortOfRisk', () => {
  // The rows of FR-015
  it.each([
    [1000, rated('possible', 'major'), null, 100, 40, 'high'],
    [1000, rated('possible', 'major'), 120, 120, 48, 'high'],
    [1000, rated('rare', 'severe'), null, 250, 12.5, 'medium'],
    [1000, rated('likely', 'minor'), null, 10, 7, 'low'],
    [1000, rated('unlikely', 'moderate'), 0, 0, 0, 'low'],
    [1000, null, 120, 120, null, null],
    [nothingEstimated, rated('possible', 'major'), null, null, null, 'high'],
    [nothingEstimated, rated('possible', 'major'), 120, 120, 48, 'high'],
    // The effort of the project is not loaded
    [undefined, rated('possible', 'major'), null, null, null, 'high'],
    [undefined, rated('possible', 'major'), 120, 120, 48, 'high'],
    // Estimated, with nothing to do
    [0, rated('likely', 'severe'), null, 0, 0, 'high'],
  ])('with %s MH, a rating of %j and a known impact of %s', (projectEffort, rating, impactMh, impact, expected, level) => {
    expect(effortOfRisk({ rating, impactMh }, projectEffort)).toEqual({ impact, expected });
    expect(rating && levelOf(rating)).toBe(level);
  });
});

describe('reserveOf', () => {
  it('adds up the risks of FR-015', () => {
    const risks = [
      risk('1', { rating: rated('possible', 'major') }),
      risk('2', { rating: rated('possible', 'major'), impactMh: 120 }),
      risk('3', { rating: rated('rare', 'severe') }),
      risk('4', { rating: rated('likely', 'minor') }),
      risk('5', { rating: rated('unlikely', 'moderate'), impactMh: 0 }),
      risk('6', { impactMh: 120 }),
    ];
    expect(reserveOf(risks, 1000)).toEqual({ effort: 107.5, riskCount: 6, notRatedCount: 1, withoutImpactCount: 0 });
  });

  it('adds up exact numbers, not the rounded ones of the rows', () => {
    const small = [1, 2, 3].map((number) => risk(String(number), { rating: rated('possible', 'minor'), impactMh: 0.1 }));
    expect(small.map((item) => expectedText(effortOfRisk(item, 1000).expected ?? NaN))).toEqual(['0.0', '0.0', '0.0']);
    expect(expectedText(reserveOf(small, 1000).effort ?? NaN)).toBe('0.1');
  });

  it('tells a reserve of 0 from none', () => {
    expect(reserveOf([risk('1', { rating: rated('likely', 'severe'), impactMh: 0 })], nothingEstimated).effort).toBe(0);
    expect(reserveOf([], 1000)).toEqual({ effort: null, riskCount: 0, notRatedCount: 0, withoutImpactCount: 0 });
  });

  it('says why no risk counts', () => {
    const risks = [risk('1', { impactMh: 8 }), risk('2', { rating: rated('likely', 'severe') }), risk('3', { rating: rated('rare', 'minor') })];
    expect(reserveOf(risks, nothingEstimated)).toEqual({ effort: null, riskCount: 3, notRatedCount: 1, withoutImpactCount: 2 });
  });
});

// The table "Expected numbers" of specs/012-project-risks/seed-risks.md
describe('the risks of the Test Project', () => {
  const projectEffort = 2529;
  const risks = [
    risk('R1'),
    risk('R2', { rating: rated('possible', 'moderate'), impactMh: 120 }),
    risk('R3', { rating: rated('possible', 'minor') }),
    risk('R4', { rating: rated('likely', 'major') }),
    risk('R5', { rating: rated('rare', 'severe') }),
    risk('R6', { rating: rated('possible', 'major') }),
    risk('R7', { rating: rated('likely', 'minor') }),
    risk('R8', { rating: rated('unlikely', 'severe'), impactMh: 0 }),
    risk('R9', { impactMh: 40 }),
    risk('R10', { rating: rated('unlikely', 'moderate') }),
    risk('R11', { rating: rated('rare', 'moderate') }),
  ];

  it.each([
    ['R2', 'medium', '120.0', '48.0'],
    ['R3', 'low', '25.3', '10.1'],
    ['R4', 'high', '252.9', '177.0'],
    ['R5', 'medium', '632.3', '31.6'],
    ['R6', 'high', '252.9', '101.2'],
    ['R7', 'low', '25.3', '17.7'],
    ['R8', 'high', '0.0', '0.0'],
    ['R10', 'low', '75.9', '15.2'],
    ['R11', 'low', '75.9', '3.8'],
  ])('%s is %s, with %s MH if it happens and %s MH expected', (name, level, impact, expected) => {
    const seeded = risks.find(({ text }) => text === name);
    const effort = seeded && effortOfRisk(seeded, projectEffort);
    expect(seeded?.rating && levelOf(seeded.rating)).toBe(level);
    expect([effort?.impact, effort?.expected].map((value) => expectedText(value ?? NaN))).toEqual([impact, expected]);
  });

  it('has a reserve of 404.6 MH, with 2 of 11 not rated', () => {
    const { effort, ...counts } = reserveOf(risks, projectEffort);
    expect(expectedText(effort ?? NaN)).toBe('404.6');
    expect(counts).toEqual({ riskCount: 11, notRatedCount: 2, withoutImpactCount: 0 });
  });
});
