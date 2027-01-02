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
  moduleDescriptionMaxLength,
  moduleNameMaxLength,
  nameMaxLength,
  riskDescriptionMaxLength,
  riskResponseNoteMaxLength,
  riskTextMaxLength,
  variantNameMaxLength,
  workItemDescriptionMaxLength,
  workItemNameMaxLength,
} from './limits';
import {
  areaShareRangeMessage,
  areaShareRequiredMessage,
  boundaryDescriptionFormSchema,
  boundaryTextSchema,
  correlationMessage,
  estimationSettingsFormSchema,
  moduleDescriptionFormSchema,
  moduleNameSchema,
  projectAreaFormSchema,
  projectDocumentFormSchema,
  projectNameSchema,
  riskDescriptionFormSchema,
  riskImpactMhPrecisionMessage,
  riskImpactMhRangeMessage,
  riskImpactMhSchema,
  riskResponseNoteFormSchema,
  riskTextSchema,
  spreadDivisorMessage,
  variantNameSchema,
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
    ['shortDescription', documentShortDescriptionMaxLength, 'A short description cannot be longer than 1,000 characters.'],
    ['origin', documentOriginMaxLength, 'An origin cannot be longer than 1,000 characters.'],
    ['content', documentContentMaxLength, 'The content of a document cannot be longer than 200,000 characters.'],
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
  const valid = { name: 'Analysis', description: '', targetWorkloadShare: '15' };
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
      'An area description cannot be longer than 1,000 characters.',
    ]);
  });

  it.each([
    ['0', 0],
    ['100', 100],
    [' 20 ', 20],
  ])('reads the share "%s"', (text, share) => {
    expect(projectAreaFormSchema([]).parse({ ...valid, targetWorkloadShare: text }).targetWorkloadShare).toBe(share);
  });

  // 1000 is too much as well, so "1,000" gets no message about separators
  it.each(['-1', '101', '12.5', '2,5', '20.0', '1,000', '1 000', 'some'])('rejects the share "%s"', (share) => {
    expect(messagesOf({ ...valid, targetWorkloadShare: share })).toEqual([areaShareRangeMessage]);
  });

  it('rejects an empty share instead of reading it as 0', () => {
    expect(messagesOf({ ...valid, targetWorkloadShare: '' })).toEqual([areaShareRequiredMessage]);
    expect(messagesOf({ ...valid, targetWorkloadShare: ' ' })).toEqual([areaShareRequiredMessage]);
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
    [riskDescriptionFormSchema, riskDescriptionMaxLength, 'The description of a risk cannot be longer than 5,000 characters.'],
    [riskResponseNoteFormSchema, riskResponseNoteMaxLength, 'The note about a response cannot be longer than 5,000 characters.'],
  ])('are any text up to the limit', (schema, maxLength, message) => {
    expect(schema.safeParse({ description: '' }).success).toBe(true);
    expect(schema.safeParse({ description: 'n'.repeat(maxLength) }).success).toBe(true);
    expect(schema.safeParse({ description: 'n'.repeat(maxLength + 1) }).error?.issues[0]?.message).toBe(message);
  });
});

describe.each([
  ['module', moduleNameSchema, moduleNameMaxLength],
  ['variant', variantNameSchema, variantNameMaxLength],
])('the name of a %s', (noun, schemaOf, maxLength) => {
  const messageOf = (name: string, others: string[] = []) => schemaOf(others).safeParse(name).error?.issues[0]?.message;

  it('joins lines and trims', () => {
    expect(schemaOf([]).parse('  Online\r\npayments\u2028now ')).toBe('Online payments now');
  });

  it('has 1 to 60 characters, counted after trimming', () => {
    expect(messageOf(` ${'n'.repeat(maxLength)} `)).toBeUndefined();
    expect(messageOf('n'.repeat(maxLength + 1))).toBe(`The name of a ${noun} cannot be longer than 60 characters.`);
    expect(messageOf(' \n ')).toBe(`The name of a ${noun} cannot be empty.`);
  });

  it('differs from all others in more than the letter case', () => {
    expect(messageOf(' ONLINE payments ', ['Sign-in', 'Online Payments'])).toBe(`Another ${noun} of this project is already called “ONLINE payments”.`);
    expect(messageOf('Online payment', ['Online Payments'])).toBeUndefined();
  });
});

describe('moduleDescriptionFormSchema', () => {
  it('is any text up to the limit, kept exactly', () => {
    expect(moduleDescriptionFormSchema.parse({ description: ' a\n\nb ' })).toEqual({ description: ' a\n\nb ' });
    expect(moduleDescriptionFormSchema.safeParse({ description: '' }).success).toBe(true);
    expect(moduleDescriptionFormSchema.safeParse({ description: 'd'.repeat(moduleDescriptionMaxLength) }).success).toBe(true);
    expect(moduleDescriptionFormSchema.safeParse({ description: 'd'.repeat(moduleDescriptionMaxLength + 1) }).error?.issues[0]?.message).toBe(
      'The description of a module cannot be longer than 1,000 characters.',
    );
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
    ['1,000', 'Type the number without separators: 1000.'],
    ['1 000', 'Type the number without separators: 1000.'],
    ['1,346.25', 'Type the number without separators: 1346.25.'],
    ['0,125', riskImpactMhPrecisionMessage],
    ['1.125', riskImpactMhPrecisionMessage],
    // 12000 would be refused too
    ['12,000', riskImpactMhRangeMessage],
  ])('refuses %j', (text, message) => {
    expect(riskImpactMhSchema.safeParse(text).error?.issues[0]?.message).toBe(message);
  });
});

describe('warrantyFormSchema', () => {
  it.each([
    ['0', 0],
    ['20', 20],
    [' 100 ', 100],
  ])('reads "%s"', (text, warranty) => {
    expect(warrantyFormSchema.parse({ warranty: text })).toEqual({ warranty });
  });

  it.each(['', '-1', '101', '2.5', '2,5', '20.0', '1,000'])('rejects "%s"', (warranty) => {
    expect(warrantyFormSchema.safeParse({ warranty }).error?.issues.map((issue) => issue.message)).toEqual([warrantyMessage]);
  });
});

describe('estimationSettingsFormSchema', () => {
  const valid = { correlation: '0.2', spreadDivisor: '6', rangeConfidence: 80 };
  const messagesOf = (values: object) => estimationSettingsFormSchema.safeParse({ ...valid, ...values }).error?.issues.map((issue) => issue.message);

  // Both limits are far below 1000
  it.each(['1,000', '1 000'])('gives "%s" the usual message', (text) => {
    expect(messagesOf({ correlation: text })).toEqual([correlationMessage]);
    expect(messagesOf({ spreadDivisor: text })).toEqual([spreadDivisorMessage]);
  });
});
