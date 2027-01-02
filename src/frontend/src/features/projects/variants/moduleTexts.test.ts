import { describe, expect, it } from 'vitest';
import { entryTexts, listText, notEstimatedText } from './moduleTexts';

describe('moduleTexts', () => {
  it('leaves out kinds of entries without any', () => {
    expect(entryTexts({ workItemCount: 5, riskCount: 1, boundaryCount: 0 })).toEqual(['5 work items', '1 risk']);
    expect(entryTexts({ workItemCount: 1, riskCount: 2, boundaryCount: 1 })).toEqual(['1 work item', '2 risks', '1 boundary']);
    expect(entryTexts({ workItemCount: 0, riskCount: 0, boundaryCount: 3 })).toEqual(['3 boundaries']);
  });

  it('joins any number of texts', () => {
    expect(listText([])).toBe('');
    expect(listText(['A'])).toBe('A');
    expect(listText(['A', 'B'])).toBe('A and B');
    expect(listText(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it('counts what is not estimated', () => {
    expect(notEstimatedText(1)).toBe('1 work item is not estimated');
    expect(notEstimatedText(8)).toBe('8 work items are not estimated');
  });
});
