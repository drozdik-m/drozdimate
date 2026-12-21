import { describe, expect, it } from 'vitest';
import { descriptionMaxLength, nameMaxLength } from './limits';
import { projectDescriptionSchema, projectNameSchema } from './schemas';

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
