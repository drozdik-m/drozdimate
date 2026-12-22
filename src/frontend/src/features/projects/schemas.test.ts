import { describe, expect, it } from 'vitest';
import {
  areaDescriptionMaxLength,
  areaNameMaxLength,
  descriptionMaxLength,
  nameMaxLength,
  workItemDescriptionMaxLength,
  workItemNameMaxLength,
} from './limits';
import {
  areaShareRangeMessage,
  areaShareRequiredMessage,
  projectAreaFormSchema,
  projectDescriptionSchema,
  projectNameSchema,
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

describe('projectDescriptionSchema', () => {
  it('accepts an empty description', () => {
    expect(projectDescriptionSchema.safeParse('').success).toBe(true);
  });

  it('keeps the text exactly', () => {
    const text = '\n\n# Plan\n\n- beds  \n';

    expect(projectDescriptionSchema.parse(text)).toBe(text);
  });

  it('accepts the longest description and rejects one character more', () => {
    expect(projectDescriptionSchema.safeParse('d'.repeat(descriptionMaxLength)).success).toBe(true);
    expect(projectDescriptionSchema.safeParse('d'.repeat(descriptionMaxLength + 1)).success).toBe(false);
  });

  it('counts an emoji as two characters, as the server does', () => {
    expect(projectDescriptionSchema.safeParse(`${'d'.repeat(descriptionMaxLength - 1)}🌱`).success).toBe(false);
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
