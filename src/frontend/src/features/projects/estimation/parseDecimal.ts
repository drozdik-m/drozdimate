/** A typed number, or why the text is none */
export type ParsedDecimal =
  | { value: number }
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
 * Reads a number the way people write it here: "0,5" and "0.5" are the same.
 * The typed decimals count, so "1,000" is refused instead of becoming 1. Nothing is rounded.
 */
export function parseDecimal(text: string, maxDecimals: number): ParsedDecimal {
  const trimmed = text.trim();
  if (trimmed === '') {
    return { problem: 'empty' };
  }
  const match = numberPattern.exec(trimmed);
  if (!match) {
    return { problem: 'notANumber' };
  }
  if ((match[1] ?? match[2] ?? '').length > maxDecimals) {
    return { problem: 'tooManyDecimals' };
  }
  return { value: Number(trimmed.replace(',', '.')) };
}
