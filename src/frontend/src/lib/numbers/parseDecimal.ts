import { plainNumber } from './plainNumber';

/** A typed number, or why the text is none */
export type ParsedDecimal =
  | { value: number }
  /** It has thousands separators. `value` is the number it seems to mean, to tell the person how to type it */
  | { problem: 'separators'; value: number }
  | {
      /**
       * - `empty`: nothing was typed
       * - `notANumber`: it holds more than digits and one comma or point
       * - `tooManyDecimals`: more were typed than allowed, zeros at the end included
       */
      problem: 'empty' | 'notANumber' | 'tooManyDecimals';
    };

const numberPattern = /^(?:\d+(?:[.,](\d*))?|[.,](\d+))$/;

/**
 * Groups of three digits with the same separator before each. Any kind of space counts, because the number may be copied.
 * It cannot start with 0: "0,125" is a decimal number. After commas, only a point can start the decimals.
 */
const groupedPatterns = [/^[1-9]\d{0,2}(?:,\d{3})+(?:\.(\d*))?$/, /^[1-9]\d{0,2}(?=(\s))(?:\1\d{3})+(?:[.,](\d*))?$/];

function readGrouped(text: string, maxDecimals: number): ParsedDecimal | undefined {
  const match = groupedPatterns.map((pattern) => pattern.exec(text)).find((found) => found !== null);
  if (!match) {
    return undefined;
  }
  const decimals = match[match.length - 1] ?? '';
  if (decimals.length > maxDecimals) {
    return { problem: 'tooManyDecimals' };
  }
  const digits = text.slice(0, text.length - decimals.length).replace(/\D/g, '');
  return { problem: 'separators', value: Number(`${digits}.${decimals}`) };
}

/**
 * Reads a number the way people write it here: "0,5" and "0.5" are the same.
 * The typed decimals count, so "1,000" is refused instead of becoming 1. Nothing is rounded.
 */
export function parseDecimal(text: string, maxDecimals: number): ParsedDecimal {
  const trimmed = text.trim();
  if (trimmed === '') {
    return { problem: 'empty' };
  }
  const match = numberPattern.exec(trimmed);
  if (match && (match[1] ?? match[2] ?? '').length <= maxDecimals) {
    return { value: Number(trimmed.replace(',', '.')) };
  }
  return readGrouped(trimmed, maxDecimals) ?? { problem: match ? 'tooManyDecimals' : 'notANumber' };
}

/** The message for a number with thousands separators. Only for a number that the field would accept, or it is refused twice */
export const separatorsMessage = (value: number): string => `Type the number without separators: ${plainNumber(value)}.`;

/** The whole number a text holds, or `undefined`: "2,5" and "1,000" are none, and neither is an empty text */
export function wholeNumberOf(text: string): number | undefined {
  const parsed = parseDecimal(text, 0);
  return 'problem' in parsed ? undefined : parsed.value;
}
