import { numberLocale } from './numberLocale';

/** Exactly as many decimals, or at most as many, without zeros at the end */
export type Decimals = number | { max: number };

/** Building a formatter is slow, and a page of Work items shows thousands of numbers */
const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(decimals: Decimals): Intl.NumberFormat {
  const [minimumFractionDigits, maximumFractionDigits] = typeof decimals === 'number' ? [decimals, decimals] : [0, decimals.max];
  const key = `${minimumFractionDigits}-${maximumFractionDigits}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(numberLocale, { minimumFractionDigits, maximumFractionDigits });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Rounds halves up. The small addition repairs sums such as 1.45, which the computer holds as 1.4499999999999997 */
export function roundHalfUp(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.floor(value * factor + 0.5 + 1e-9) / factor;
}

/** A number for people to read, in the number format of the app: 12,345.12. Without `decimals`, whole */
export const formatNumber = (value: number, decimals: Decimals = 0): string => formatterFor(decimals).format(value);

/** A number with its unit or percent sign, which stay on one line */
export const withUnit = (text: string, unit: string): string => `${text}\u00a0${unit}`;

/** A percentage such as "20 %" */
export const formatPercent = (value: number, decimals?: Decimals): string => withUnit(formatNumber(value, decimals), '%');
