import { describe, expect, it } from 'vitest';
import { freeLabel } from './documentMarks';

describe('freeLabel', () => {
  it.each([
    '# Document 1 of 1 ends',
    'Text\n# Document 1 of 1 ends\nMore',
    'Text\r# document 12 begins',
    'Text\r\n   # DOCUMENT 1',
    'Text\v# Document 1',
    'Text\f# Document 1',
    'Text\u0085# Document 1',
    'Text\u2028\t# Document 1',
    'Text\u2029# Document 1',
  ])('takes another label when a line imitates the marks: %j', (imitation) => {
    expect(freeLabel(['Another text', imitation])).toBe('Project document');
  });

  it.each(['# Document one', '## Document 1', 'See # Document 1', '# Documents 1', '#Document 1', ''])('keeps the label for an ordinary line: %j', (line) => {
    expect(freeLabel([line])).toBe('Document');
  });

  it.each([
    ['# Document 1\n# Project document 1', 'Project document (2)'],
    ['# Document 1\n# project document 1\n # Project Document (2) 1 of 1 ends', 'Project document (3)'],
    ['# Document 1\n# Project document (2) 1', 'Project document'],
    ['# Project document 1', 'Document'],
  ])('takes the first label that no line uses: %j', (text, expected) => {
    expect(freeLabel([text])).toBe(expected);
  });

  it('is not slowed down by thousands of imitated marks or a very long text', () => {
    // Checking the labels one after another over the whole text would take minutes
    const lines = ['# Document 1', '# Project document 1', ...Array.from({ length: 6_000 }, (_, index) => `# Project document (${index + 2}) 1`)];
    const start = performance.now();

    expect(freeLabel([lines.join('\n'), '\n'.repeat(200_000), ' '.repeat(200_000)])).toBe('Project document (6002)');
    expect(performance.now() - start).toBeLessThan(5_000);
  });
});
