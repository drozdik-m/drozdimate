import { withUnit } from '@/lib/numbers';
import { effortText, expectedText, rangeText, type EffortRange } from '../estimation/effort';

// Everything is calculated in man-hours. Only what is shown is converted, and then rounded (015 research R-05)

export type EffortUnit = 'mh' | 'md';

export const effortUnits: readonly EffortUnit[] = ['mh', 'md'];

export const hoursPerManDay = 8;

export const unitNames: Readonly<Record<EffortUnit, string>> = { mh: 'MH', md: 'MD' };

/** Man-hours as a number of the unit */
export const inUnit = (effort: number, unit: EffortUnit): number => (unit === 'md' ? effort / hoursPerManDay : effort);

/** A sum of entered numbers, without its unit */
export const sumIn = (unit: EffortUnit, effort: number): string => effortText(inUnit(effort, unit));

/** A calculated effort, without its unit */
export const effortIn = (unit: EffortUnit, effort: number): string => expectedText(inUnit(effort, unit));

/** An effort that comes on top, such as "+404.6". One that is shown as 0 has no plus */
export function extraEffortIn(unit: EffortUnit, effort: number): string {
  const text = effortIn(unit, effort);
  return text === effortIn(unit, 0) ? text : `+${text}`;
}

/** A calculated effort such as "316.1 MD" */
export const effortWithUnit = (unit: EffortUnit, effort: number): string => withUnit(effortIn(unit, effort), unitNames[unit]);

/** A range such as "272 to 360 MD" */
export const rangeWithUnit = (unit: EffortUnit, expected: number, { low, high }: EffortRange): string =>
  withUnit(rangeText(inUnit(expected, unit), { low: inUnit(low, unit), high: inUnit(high, unit) }), unitNames[unit]);
