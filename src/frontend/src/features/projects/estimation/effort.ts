import type { EstimationSettings, ThreePointEstimate } from '../api';

/** The ends of the range of an area or a project, in man-hours */
export interface EffortRange {
  low: number;
  high: number;
}

/** All a total needs to know about one estimated item, whatever technique the estimate comes from (FR-026) */
export interface ItemEffort {
  expected: number;
  /** How far the actual effort may lie from the expected one, as a standard deviation */
  uncertainty: number;
}

/** The settings a range is calculated with */
export type SettingsInUse = Pick<EstimationSettings, 'correlation' | 'spreadDivisor' | 'rangeConfidence'>;

/** What the estimated leaves below a branch add up to, and how many leaves have no estimate */
export interface EffortSums extends ThreePointEstimate {
  leafCount: number;
  missingCount: number;
  expected: number;
}

/** The distance from the expected effort to an end of the range by confidence. Equal to `RangeConfidence.Factors` on the server */
const rangeFactors: Readonly<Record<number, number>> = { 50: 0.674, 80: 1.282, 90: 1.645, 95: 1.96 };

/** From this shown effort on, the ends of its range have no decimals */
const wholeRangeFrom = 10;

/** From this shown number on, sums and expected efforts have no decimals, so they fit their column */
const wholeNumberFrom = 10_000;

/** The expected effort of one item by the PERT formula */
export const expectedEffort = ({ optimistic, mostLikely, pessimistic }: ThreePointEstimate): number =>
  (optimistic + 4 * mostLikely + pessimistic) / 6;

/** What totals need to know about an estimate */
export const effortOf = (estimate: ThreePointEstimate, { spreadDivisor }: Pick<SettingsInUse, 'spreadDivisor'>): ItemEffort => ({
  expected: expectedEffort(estimate),
  uncertainty: (estimate.pessimistic - estimate.optimistic) / spreadDivisor,
});

/** The range of several items together; nothing without items. How they are nested makes no difference */
export function rangeOf(efforts: readonly ItemEffort[], { correlation, rangeConfidence }: SettingsInUse): EffortRange | undefined {
  if (efforts.length === 0) {
    return undefined;
  }
  let expected = 0;
  let uncertainties = 0;
  let squares = 0;
  for (const effort of efforts) {
    expected += effort.expected;
    uncertainties += effort.uncertainty;
    squares += effort.uncertainty ** 2;
  }
  // Independent items partly cancel out, items that move together add up in full; the correlation weighs the two
  const uncertainty = Math.sqrt((1 - correlation) * squares + correlation * uncertainties ** 2);
  const distance = rangeFactors[rangeConfidence] * uncertainty;
  return { low: Math.max(0, expected - distance), high: expected + distance };
}

/** Rounds halves up. The small addition repairs sums such as 1.45, which the computer holds as 1.4499999999999997 */
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.floor(value * factor + 0.5 + 1e-9) / factor;
}

/** An entered number or a sum of them: at most two decimals, without trailing zeros */
export function effortText(value: number): string {
  const rounded = round(value, 2);
  return String(rounded < wholeNumberFrom ? rounded : round(value, 0));
}

/** An expected effort: always one decimal, so it cannot be mistaken for an entered number */
export function expectedText(value: number): string {
  const rounded = round(value, 1);
  return rounded < wholeNumberFrom ? rounded.toFixed(1) : String(round(value, 0));
}

/** A range, such as "19 to 31". The shown expected effort beside it decides about decimals */
export function rangeText(expected: number, { low, high }: EffortRange): string {
  const decimals = round(expected, 1) < wholeRangeFrom ? 1 : 0;
  return `${round(low, decimals).toFixed(decimals)} to ${round(high, decimals).toFixed(decimals)}`;
}
