import type { ThreePointEstimate } from '../api';
import { effortMax, effortMaxDecimals, effortMin } from '../limits';
import { parseDecimal } from './parseDecimal';

/** The numbers of an estimate in the order people enter them: first the range, then a value in it */
export const estimateFields = ['optimistic', 'pessimistic', 'mostLikely'] as const;

export type EstimateField = (typeof estimateFields)[number];

/** The names of the numbers, as the columns show them */
export const estimateLabels: Readonly<Record<EstimateField, string>> = {
  optimistic: 'Optimistic',
  pessimistic: 'Pessimistic',
  mostLikely: 'Most likely',
};

/** The three numbers as typed */
export type EstimateTexts = Readonly<Record<EstimateField, string>>;

/** What three typed numbers mean for an item */
export type EstimateReading =
  | { kind: 'estimate'; estimate: ThreePointEstimate }
  /** All three are empty, and the item has an estimate */
  | { kind: 'remove' }
  /** The same as stored */
  | { kind: 'unchanged' }
  /** Some are missing, or a rule is broken. `field` is the number the message is about */
  | { kind: 'incomplete' | 'invalid'; field: EstimateField; message: string };

/** The texts an estimate is edited from; empty ones without an estimate */
export function toEstimateTexts(estimate: ThreePointEstimate | null): EstimateTexts {
  return {
    optimistic: estimate ? String(estimate.optimistic) : '',
    pessimistic: estimate ? String(estimate.pessimistic) : '',
    mostLikely: estimate ? String(estimate.mostLikely) : '',
  };
}

/** Whether nothing was typed that differs, apart from spaces around a number */
export const isSameTexts = (a: EstimateTexts, b: EstimateTexts) => estimateFields.every((field) => a[field].trim() === b[field].trim());

/** The estimate three typed numbers form: `null` when all are empty, `undefined` when some are missing or break a rule */
export function estimateOf(texts: EstimateTexts): ThreePointEstimate | null | undefined {
  const reading = readEstimate(texts, null);
  return reading.kind === 'estimate' ? reading.estimate : reading.kind === 'unchanged' ? null : undefined;
}

/** The three texts in one line, such as "1 / 6 / 2", with a dash for each empty one */
export const estimateTextsLine = (texts: EstimateTexts) => estimateFields.map((field) => texts[field].trim() || '–').join(' / ');

const nameOf = (field: EstimateField) => estimateLabels[field].toLowerCase();

/** Whether two items have the same numbers, or neither has any */
export const isSameEstimate = (a: ThreePointEstimate | null, b: ThreePointEstimate | null) =>
  a === null || b === null ? a === b : estimateFields.every((field) => a[field] === b[field]);

/** Reads the typed numbers by the rules of the server. `stored` is the estimate they were edited from */
export function readEstimate(texts: EstimateTexts, stored: ThreePointEstimate | null): EstimateReading {
  const values: Partial<Record<EstimateField, number>> = {};
  const missing: EstimateField[] = [];
  const invalid = (field: EstimateField, message: string): EstimateReading => ({ kind: 'invalid', field, message });

  for (const field of estimateFields) {
    const parsed = parseDecimal(texts[field], effortMaxDecimals);
    if ('value' in parsed) {
      if (parsed.value < effortMin || parsed.value > effortMax) {
        return invalid(field, `An effort must be from ${effortMin} to ${effortMax.toLocaleString('en')} man-hours.`);
      }
      values[field] = parsed.value;
    } else if (parsed.problem === 'empty') {
      missing.push(field);
    } else if (parsed.problem === 'tooManyDecimals') {
      return invalid(field, `An effort can have at most ${effortMaxDecimals} decimal places.`);
    } else {
      return invalid(field, `Enter the ${nameOf(field)} effort as a plain number, such as 2 or 0.5.`);
    }
  }

  if (missing.length === estimateFields.length) {
    return { kind: stored ? 'remove' : 'unchanged' };
  }
  const { optimistic, pessimistic, mostLikely } = values;
  if (optimistic === undefined || pessimistic === undefined || mostLikely === undefined) {
    return { kind: 'incomplete', field: missing[0], message: `Enter the ${missing.map(nameOf).join(' and ')} effort too.` };
  }

  // The range first: without a valid one, no most likely effort could be right
  if (pessimistic < optimistic) {
    return invalid('pessimistic', 'The pessimistic effort cannot be below the optimistic one.');
  }
  if (mostLikely < optimistic || mostLikely > pessimistic) {
    return invalid('mostLikely', `The most likely effort must be between ${optimistic} and ${pessimistic}.`);
  }
  const estimate = { optimistic, pessimistic, mostLikely };
  return isSameEstimate(estimate, stored) ? { kind: 'unchanged' } : { kind: 'estimate', estimate };
}
