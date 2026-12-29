import { describe, expect, it } from 'vitest';
import {
  areaDescriptionMaxLength,
  areaNameMaxLength,
  boundaryDescriptionMaxLength,
  boundaryTextMaxLength,
  documentContentMaxLength,
  documentNameMaxLength,
  documentOriginMaxLength,
  documentShortDescriptionMaxLength,
  nameMaxLength,
  riskDescriptionMaxLength,
  riskResponseNoteMaxLength,
  riskTextMaxLength,
  workItemDescriptionMaxLength,
  workItemNameMaxLength,
} from './limits';
import {
  areaShareRangeMessage,
  areaShareRequiredMessage,
  boundaryDescriptionFormSchema,
  boundaryTextSchema,
  projectAreaFormSchema,
  projectDocumentFormSchema,
  projectNameSchema,
  riskDescriptionFormSchema,
  riskImpactMhPrecisionMessage,
  riskImpactMhRangeMessage,
  riskImpactMhSchema,
  riskResponseNoteFormSchema,
  riskTextSchema,
  warrantyFormSchema,
  warrantyMessage,
  workItemDescriptionFormSchema,
  workItemNameSchema,
} from './schemas';

describe('projectNameSchema', () => {
  it('accepts a name and trims it', () => {
    expect(projectNameSchema.parse('  Garden ')).toBe('Garden');
  });

  it.each(['', '   ', '\t\n'])('rejects the empty name %j', (value) => {
    const result = projectNameSchema.safeParse(value);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('A project name cannot be empty.');
  });

  it('accepts the longest name, counting after trimming', () => {
    expect(projectNameSchema.safeParse(` ${'n'.repeat(nameMaxLength)} `).success).toBe(true);
  });

  it('counts an emoji in a name as two characters, as the server does', () => {
    expect(projectNameSchema.safeParse(`${'n'.repeat(nameMaxLength - 1)}🌱`).success).toBe(false);
  });

  it('rejects a longer name', () => {
    const result = projectNameSchema.safeParse('n'.repeat(nameMaxLength + 1));

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('A project name cannot be longer than 100 characters.');
  });
});

describe('projectDocumentFormSchema', () => {
  const valid = { name: 'Client brief', shortDescription: '', origin: '', content: '' };
  const messagesOf = (values: object, otherNames: string[] = []) =>
    projectDocumentFormSchema(otherNames).safeParse(values).error?.issues.map((issue) => issue.message) ?? [];

  it('needs a name only', () => {
    expect(messagesOf(valid)).toEqual([]);
    expect(messagesOf({ ...valid, name: ' \t' })).toContain('A document name cannot be empty.');
  });

  it('trims the name and the origin, and keeps the two texts exactly', () => {
    const text = '\n\n# Plan  \n';

    expect(projectDocumentFormSchema([]).parse({ name: '  Client brief ', shortDescription: text, origin: ' e-mail ', content: text })).toEqual({
      name: 'Client brief',
      shortDescription: text,
      origin: 'e-mail',
      content: text,
    });
  });

  it.each([
    ['name', documentNameMaxLength, 'A document name cannot be longer than 100 characters.'],
    ['shortDescription', documentShortDescriptionMaxLength, 'A short description cannot be longer than 1000 characters.'],
    ['origin', documentOriginMaxLength, 'An origin cannot be longer than 1000 characters.'],
    ['content', documentContentMaxLength, 'The content of a document cannot be longer than 200000 characters.'],
  ])('accepts the longest %s and rejects one character more', (field, longest, message) => {
    expect(messagesOf({ ...valid, [field]: 'd'.repeat(longest) })).toEqual([]);
    expect(messagesOf({ ...valid, [field]: 'd'.repeat(longest + 1) })).toEqual([message]);
  });

  it('refuses the name of another document, ignoring letter case and surrounding spaces', () => {
    const message = 'Another document of this project already has this name.';

    expect(messagesOf({ ...valid, name: ' client BRIEF ' }, ['Glossary', 'Client brief'])).toEqual([message]);
    expect(messagesOf(valid, ['Glossary'])).toEqual([]);
  });
});

describe('projectAreaFormSchema', () => {
  const valid = { name: 'Analysis', description: '', targetWorkloadShare: 15 };
  const messagesOf = (values: object, otherNames: string[] = []) =>
    projectAreaFormSchema(otherNames).safeParse(values).error?.issues.map((issue) => issue.message) ?? [];

  it('accepts a row and trims the name', () => {
    expect(projectAreaFormSchema([]).parse({ ...valid, name: '  Analysis ' }).name).toBe('Analysis');
  });

  it.each(['', '   '])('rejects the empty name %j', (name) => {
    expect(messagesOf({ ...valid, name })).toEqual(['An area name cannot be empty.']);
  });

  it('accepts the longest name and rejects one character more', () => {
    expect(messagesOf({ ...valid, name: 'n'.repeat(areaNameMaxLength) })).toEqual([]);
    expect(messagesOf({ ...valid, name: 'n'.repeat(areaNameMaxLength + 1) })).toEqual([
      'An area name cannot be longer than 100 characters.',
    ]);
  });

  it('rejects the name of another row in another letter case', () => {
    expect(messagesOf({ ...valid, name: 'DESIGN ' }, ['Analysis', 'Design'])).toEqual([
      'Another area of this project already has this name.',
    ]);
  });

  it('keeps the description exactly and rejects one character over the limit', () => {
    const text = 'First line\n\nSecond line ';
    expect(projectAreaFormSchema([]).parse({ ...valid, description: text }).description).toBe(text);
    expect(messagesOf({ ...valid, description: 'd'.repeat(areaDescriptionMaxLength + 1) })).toEqual([
      'An area description cannot be longer than 1000 characters.',
    ]);
  });

  it.each([0, 100])('accepts the share %d', (share) => {
    expect(messagesOf({ ...valid, targetWorkloadShare: share })).toEqual([]);
  });

  it.each([-1, 101, 12.5])('rejects the share %d', (share) => {
    expect(messagesOf({ ...valid, targetWorkloadShare: share })).toEqual([areaShareRangeMessage]);
  });

  it('rejects an empty share instead of reading it as 0', () => {
    expect(messagesOf({ ...valid, targetWorkloadShare: null })).toEqual([areaShareRequiredMessage]);
  });
});

describe('workItemNameSchema', () => {
  const messageOf = (name: string) => workItemNameSchema.safeParse(name).error?.issues[0]?.message;

  it('trims the name and turns pasted line breaks into spaces', () => {
    expect(workItemNameSchema.parse('  Login\r\nform\n')).toBe('Login form');
  });

  it.each(['', '   ', '\n'])('rejects the empty name %j', (name) => {
    expect(messageOf(name)).toBe('A work item name cannot be empty.');
  });

  it('accepts the longest name and says how much a longer one is over', () => {
    expect(messageOf(` ${'n'.repeat(workItemNameMaxLength)} `)).toBeUndefined();
    expect(messageOf('n'.repeat(workItemNameMaxLength + 3))).toBe(
      'A work item name cannot be longer than 200 characters. This one is 3 too long.',
    );
  });
});

describe('workItemDescriptionFormSchema', () => {
  it('keeps the text exactly and accepts an empty one', () => {
    expect(workItemDescriptionFormSchema.parse({ description: ' a\n\nb ' })).toEqual({ description: ' a\n\nb ' });
    expect(workItemDescriptionFormSchema.safeParse({ description: '' }).success).toBe(true);
  });

  it('accepts the longest description and rejects one character more', () => {
    expect(workItemDescriptionFormSchema.safeParse({ description: 'd'.repeat(workItemDescriptionMaxLength) }).success).toBe(true);
    expect(workItemDescriptionFormSchema.safeParse({ description: 'd'.repeat(workItemDescriptionMaxLength + 1) }).success).toBe(false);
  });
});

describe('boundaryTextSchema', () => {
  const messageOf = (text: string) => boundaryTextSchema.safeParse(text).error?.issues[0]?.message;

  it('trims the text and turns every kind of line break into a space', () => {
    expect(boundaryTextSchema.parse('  Must run\r\nin\vthe\u2028cloud\n')).toBe('Must run in the cloud');
  });

  it.each(['', '   ', '\n'])('rejects the empty text %j', (text) => {
    expect(messageOf(text)).toBe('The text of a boundary cannot be empty.');
  });

  it('accepts the longest text and says how much a longer one is over', () => {
    expect(messageOf(` ${'t'.repeat(boundaryTextMaxLength)} `)).toBeUndefined();
    expect(messageOf('t'.repeat(boundaryTextMaxLength + 1))).toBe('1 character too long. A boundary can have at most 500.');
    expect(messageOf('t'.repeat(boundaryTextMaxLength + 12))).toBe('12 characters too long. A boundary can have at most 500.');
  });
});

describe('boundaryDescriptionFormSchema', () => {
  it('keeps the text exactly and accepts an empty one', () => {
    expect(boundaryDescriptionFormSchema.parse({ description: ' a\n\nb ' })).toEqual({ description: ' a\n\nb ' });
    expect(boundaryDescriptionFormSchema.safeParse({ description: '' }).success).toBe(true);
  });

  it('accepts the longest description and rejects one character more', () => {
    expect(boundaryDescriptionFormSchema.safeParse({ description: 'd'.repeat(boundaryDescriptionMaxLength) }).success).toBe(true);
    expect(boundaryDescriptionFormSchema.safeParse({ description: 'd'.repeat(boundaryDescriptionMaxLength + 1) }).success).toBe(false);
  });
});

describe('riskTextSchema', () => {
  const messageOf = (text: string) => riskTextSchema.safeParse(text).error?.issues[0]?.message;

  it('joins lines and trims', () => {
    expect(riskTextSchema.parse('  The gateway\nmay change ')).toBe('The gateway may change');
  });

  it.each([
    ['   ', 'The text of a risk cannot be empty.'],
    ['n'.repeat(riskTextMaxLength + 1), '1 character too long. A risk can have at most 500.'],
    ['n'.repeat(riskTextMaxLength + 12), '12 characters too long. A risk can have at most 500.'],
  ])('refuses %j', (text, message) => {
    expect(messageOf(text)).toBe(message);
  });

  it('accepts the longest text, counting after trimming', () => {
    expect(messageOf(` ${'n'.repeat(riskTextMaxLength)} `)).toBeUndefined();
  });
});

describe('the description of a risk and the note about its response', () => {
  it.each([
    [riskDescriptionFormSchema, riskDescriptionMaxLength, 'The description of a risk cannot be longer than 5000 characters.'],
    [riskResponseNoteFormSchema, riskResponseNoteMaxLength, 'The note about a response cannot be longer than 5000 characters.'],
  ])('are any text up to the limit', (schema, maxLength, message) => {
    expect(schema.safeParse({ description: '' }).success).toBe(true);
    expect(schema.safeParse({ description: 'n'.repeat(maxLength) }).success).toBe(true);
    expect(schema.safeParse({ description: 'n'.repeat(maxLength + 1) }).error?.issues[0]?.message).toBe(message);
  });
});

describe('riskImpactMhSchema', () => {
  it.each([
    ['', null],
    ['  ', null],
    ['0', 0],
    ['120', 120],
    ['12,5', 12.5],
    ['0.25', 0.25],
    ['10000', 10_000],
  ])('reads %j', (text, value) => {
    expect(riskImpactMhSchema.parse(text)).toBe(value);
  });

  it.each([
    ['10000.01', riskImpactMhRangeMessage],
    ['-1', riskImpactMhRangeMessage],
    ['many', riskImpactMhRangeMessage],
    ['1.005', riskImpactMhPrecisionMessage],
    // Not 1: a comma is a decimal separator here
    ['1,000', riskImpactMhPrecisionMessage],
  ])('refuses %j', (text, message) => {
    expect(riskImpactMhSchema.safeParse(text).error?.issues[0]?.message).toBe(message);
  });
});

describe('warrantyFormSchema', () => {
  it.each([0, 20, 100])('accepts %s', (warranty) => {
    expect(warrantyFormSchema.parse({ warranty })).toEqual({ warranty });
  });

  it.each([null, -1, 101, 2.5])('rejects %s', (warranty) => {
    expect(warrantyFormSchema.safeParse({ warranty }).error?.issues.map((issue) => issue.message)).toEqual([warrantyMessage]);
  });
});
