import { describe, expect, it } from 'vitest';
import { readEstimate, toEstimateTexts, type EstimateTexts } from './estimate';

const texts = (optimistic: string, pessimistic: string, mostLikely: string): EstimateTexts => ({ optimistic, pessimistic, mostLikely });
const stored = { optimistic: 1, pessimistic: 6, mostLikely: 2 };

describe('toEstimateTexts', () => {
  it('writes the numbers without trailing zeros, and nothing without an estimate', () => {
    expect(toEstimateTexts({ optimistic: 0, pessimistic: 1000, mostLikely: 2.5 })).toEqual(texts('0', '1000', '2.5'));
    expect(toEstimateTexts(null)).toEqual(texts('', '', ''));
  });
});

describe('readEstimate', () => {
  it.each([
    [texts('1', '6', '2'), { optimistic: 1, pessimistic: 6, mostLikely: 2 }],
    [texts('0,5', '1.5', ' 1 '), { optimistic: 0.5, pessimistic: 1.5, mostLikely: 1 }],
    [texts('0', '0', '0'), { optimistic: 0, pessimistic: 0, mostLikely: 0 }],
    [texts('3', '3', '3'), { optimistic: 3, pessimistic: 3, mostLikely: 3 }],
    [texts('0.01', '1000', '1000'), { optimistic: 0.01, pessimistic: 1000, mostLikely: 1000 }],
  ])('reads %o as an estimate', (typed, estimate) => {
    expect(readEstimate(typed, null)).toEqual({ kind: 'estimate', estimate });
  });

  it('removes a stored estimate when all three are empty', () => {
    expect(readEstimate(texts('', ' ', ''), stored)).toEqual({ kind: 'remove' });
  });

  it.each([
    [texts('', '', ''), null],
    [texts('1', '6', '2'), stored],
    [texts('1.0', '6,00', '02'), stored],
  ])('calls %o unchanged', (typed, before) => {
    expect(readEstimate(typed, before)).toEqual({ kind: 'unchanged' });
  });

  it.each([
    [texts('', '6', '2'), 'optimistic', 'Enter the optimistic effort too.'],
    [texts('1', '', '2'), 'pessimistic', 'Enter the pessimistic effort too.'],
    [texts('1', '6', ''), 'mostLikely', 'Enter the most likely effort too.'],
    [texts('1', '', ''), 'pessimistic', 'Enter the pessimistic and most likely effort too.'],
    [texts('', '6', ''), 'optimistic', 'Enter the optimistic and most likely effort too.'],
  ])('asks for what is missing in %o', (typed, field, message) => {
    expect(readEstimate(typed, stored)).toEqual({ kind: 'incomplete', field, message });
  });

  it.each([
    [texts('8', '5', '6'), 'pessimistic', 'The pessimistic effort cannot be below the optimistic one.'],
    [texts('8', '5', '99'), 'pessimistic', 'The pessimistic effort cannot be below the optimistic one.'],
    [texts('5', '8', '3'), 'mostLikely', 'The most likely effort must be between 5 and 8.'],
    [texts('0.5', '8', '8.01'), 'mostLikely', 'The most likely effort must be between 0.5 and 8.'],
    [texts('1', '1000.01', '2'), 'pessimistic', 'An effort must be from 0 to 1,000 man-hours.'],
    [texts('1.234', '6', '2'), 'optimistic', 'An effort can have at most 2 decimal places.'],
    [texts('1', '1,000', '2'), 'pessimistic', 'An effort can have at most 2 decimal places.'],
    [texts('1', '6', '2 MH'), 'mostLikely', 'Enter the most likely effort as a plain number, such as 2 or 0.5.'],
    [texts('-1', '6', ''), 'optimistic', 'Enter the optimistic effort as a plain number, such as 2 or 0.5.'],
  ])('names the broken rule in %o', (typed, field, message) => {
    expect(readEstimate(typed, null)).toEqual({ kind: 'invalid', field, message });
  });
});
