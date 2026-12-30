import { describe, expect, it } from 'vitest';
import { readEstimate, toEstimateTexts, type EstimateTexts } from './estimate';

const texts = (optimistic: string, mostLikely: string, pessimistic: string): EstimateTexts => ({ optimistic, mostLikely, pessimistic });
const stored = { optimistic: 1, mostLikely: 2, pessimistic: 6 };

describe('toEstimateTexts', () => {
  it('writes the numbers without trailing zeros, and nothing without an estimate', () => {
    expect(toEstimateTexts({ optimistic: 0, mostLikely: 2.5, pessimistic: 1000 })).toEqual(texts('0', '2.5', '1000'));
    expect(toEstimateTexts(null)).toEqual(texts('', '', ''));
  });
});

describe('readEstimate', () => {
  it.each([
    [texts('1', '2', '6'), { optimistic: 1, mostLikely: 2, pessimistic: 6 }],
    [texts('0,5', ' 1 ', '1.5'), { optimistic: 0.5, mostLikely: 1, pessimistic: 1.5 }],
    [texts('0', '0', '0'), { optimistic: 0, mostLikely: 0, pessimistic: 0 }],
    [texts('3', '3', '3'), { optimistic: 3, mostLikely: 3, pessimistic: 3 }],
    [texts('0.01', '1000', '1000'), { optimistic: 0.01, mostLikely: 1000, pessimistic: 1000 }],
  ])('reads %o as an estimate', (typed, estimate) => {
    expect(readEstimate(typed, null)).toEqual({ kind: 'estimate', estimate });
  });

  it('removes a stored estimate when all three are empty', () => {
    expect(readEstimate(texts('', '', ' '), stored)).toEqual({ kind: 'remove' });
  });

  it.each([
    [texts('', '', ''), null],
    [texts('1', '2', '6'), stored],
    [texts('1.0', '02', '6,00'), stored],
  ])('calls %o unchanged', (typed, before) => {
    expect(readEstimate(typed, before)).toEqual({ kind: 'unchanged' });
  });

  it.each([
    [texts('', '2', '6'), 'optimistic', 'Enter the optimistic effort too.'],
    [texts('1', '2', ''), 'pessimistic', 'Enter the pessimistic effort too.'],
    [texts('1', '', '6'), 'mostLikely', 'Enter the most likely effort too.'],
    [texts('1', '', ''), 'mostLikely', 'Enter the most likely and pessimistic effort too.'],
    [texts('', '', '6'), 'optimistic', 'Enter the optimistic and most likely effort too.'],
  ])('asks for what is missing in %o', (typed, field, message) => {
    expect(readEstimate(typed, stored)).toEqual({ kind: 'incomplete', field, message });
  });

  it.each([
    [texts('8', '6', '5'), 'pessimistic', 'The pessimistic effort cannot be below the optimistic one.'],
    [texts('8', '99', '5'), 'pessimistic', 'The pessimistic effort cannot be below the optimistic one.'],
    [texts('5', '3', '8'), 'mostLikely', 'The most likely effort must be between 5 and 8.'],
    [texts('0.5', '8.01', '8'), 'mostLikely', 'The most likely effort must be between 0.5 and 8.'],
    [texts('1', '2', '1000.01'), 'pessimistic', 'An effort must be from 0 to 1,000 man-hours.'],
    [texts('1.234', '2', '6'), 'optimistic', 'An effort can have at most 2 decimal places.'],
    [texts('1', '2', '1,000'), 'pessimistic', 'Type the number without separators: 1000.'],
    [texts('1', '2', '1 000'), 'pessimistic', 'Type the number without separators: 1000.'],
    // 1346.25 would be refused too
    [texts('1', '2', '1,346.25'), 'pessimistic', 'An effort must be from 0 to 1,000 man-hours.'],
    [texts('0,125', '2', '6'), 'optimistic', 'An effort can have at most 2 decimal places.'],
    [texts('1', '2 MH', '6'), 'mostLikely', 'Enter the most likely effort as a plain number, such as 2 or 0.5.'],
    [texts('-1', '', '6'), 'optimistic', 'Enter the optimistic effort as a plain number, such as 2 or 0.5.'],
  ])('names the broken rule in %o', (typed, field, message) => {
    expect(readEstimate(typed, null)).toEqual({ kind: 'invalid', field, message });
  });
});
