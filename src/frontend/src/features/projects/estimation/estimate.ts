import { formatNumber, parseDecimal, plainNumber, separatorsMessage } from '@/lib/numbers';
import type { ThreePointEstimate } from '../api';
import { effortMax, effortMaxDecimals, effortMin } from '../limits';

/** The numbers of an estimate in the order people read and enter them, from the lowest to the highest */
export const estimateFields = ['optimistic', 'mostLikely', 'pessimistic'] as const;

export type EstimateField = (typeof estimateFields)[number];

/** The names of the numbers, as the columns show them */
export const estimateLabels: Readonly<Record<EstimateField, string>> = {
  optimistic: 'Optimistic',
  mostLikely: 'Most likely',
  pessimistic: 'Pessimistic',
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
    optimistic: estimate ? plainNumber(estimate.optimistic) : '',
    mostLikely: estimate ? plainNumber(estimate.mostLikely) : '',
    pessimistic: estimate ? plainNumber(estimate.pessimistic) : '',
  };
}

/** Whether nothing was typed that differs, apart from spaces around a number */
export const isSameTexts = (a: EstimateTexts, b: EstimateTexts) => estimateFields.every((field) => a[field].trim() === b[field].trim());

/** The estimate three typed numbers form: `null` when all are empty, `undefined` when some are missing or break a rule */
export function estimateOf(texts: EstimateTexts): ThreePointEstimate | null | undefined {
  const reading = readEstimate(texts, null);
  return reading.kind === 'estimate' ? reading.estimate : reading.kind === 'unchanged' ? null : undefined;
}

/** The three texts in one line, such as "1 / 2 / 6", with a dash for each empty one */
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
        return invalid(field, `An effort must be from ${formatNumber(effortMin)} to ${formatNumber(effortMax)} man-hours.`);
      }
      if ('problem' in parsed) {
        return invalid(field, separatorsMessage(parsed.value));
      }
      values[field] = parsed.value;
    } else if (parsed.problem === 'empty') {
      missing.push(field);
    } else if (parsed.problem === 'tooManyDecimals') {
      return invalid(field, `An effort can have at most ${formatNumber(effortMaxDecimals)} decimal places.`);
    } else {
      return invalid(field, `Enter the ${nameOf(field)} effort as a plain number, such as 2 or 0.5.`);
    }
  }

  if (missing.length === estimateFields.length) {
    return { kind: stored ? 'remove' : 'unchanged' };
  }
  const { optimistic, mostLikely, pessimistic } = values;
  if (optimistic === undefined || mostLikely === undefined || pessimistic === undefined) {
    return { kind: 'incomplete', field: missing[0], message: `Enter the ${missing.map(nameOf).join(' and ')} effort too.` };
  }

  // The range is checked first: without a valid one, no most likely effort could be right
  if (pessimistic < optimistic) {
    return invalid('pessimistic', 'The pessimistic effort cannot be below the optimistic one.');
  }
  if (mostLikely < optimistic || mostLikely > pessimistic) {
    return invalid('mostLikely', `The most likely effort must be between ${formatNumber(optimistic, { max: effortMaxDecimals })} and ${formatNumber(pessimistic, { max: effortMaxDecimals })}.`);
  }
  const estimate = { optimistic, mostLikely, pessimistic };
  return isSameEstimate(estimate, stored) ? { kind: 'unchanged' } : { kind: 'estimate', estimate };
}
