import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import noPlainNumbers from './noPlainNumbers.js';

const fixtures = path.join(import.meta.dirname, 'fixtures');

/** The rule alone, over the files in `fixtures`. They have a tsconfig of their own, because the rule reads types */
const eslint = new ESLint({
  cwd: fixtures,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ['**/*.tsx'],
      languageOptions: { parser: tseslint.parser, parserOptions: { projectService: true, tsconfigRootDir: fixtures } },
      plugins: { app: { rules: { 'no-plain-numbers': noPlainNumbers } } },
      rules: { 'app/no-plain-numbers': 'error' },
    },
  ],
});

async function findings(file: string) {
  const [result] = await eslint.lintFiles([file]);
  return result.messages.map(({ line, message }) => ({ line, message }));
}

describe('noPlainNumbers', () => {
  it('reports every number that goes around the shared format', async () => {
    const marked = readFileSync(path.join(fixtures, 'reported.tsx'), 'utf8')
      .split(/\r?\n/)
      .flatMap((text, index) => (/(?:\/\/|\/\*) reported(?: \*\/\})?$/.test(text) ? [index + 1] : []));

    expect(marked.length).toBeGreaterThan(0);
    expect((await findings('reported.tsx')).map(({ line }) => line)).toEqual(marked);
  }, 30_000);

  it('accepts formatted numbers, numbers that nobody reads, and content that is not only a number', async () => {
    expect(await findings('accepted.tsx')).toEqual([]);
  }, 30_000);

  it('names what to use instead', async () => {
    const messages = (await findings('reported.tsx')).map(({ message }) => message);

    expect(messages[0]).toContain('formatNumber');
    expect(messages[0]).toContain('plainNumber');
    expect(messages.at(-1)).toContain('Only "@/lib/numbers" knows the number format');
  }, 30_000);
});

describe('the lint rules of the app', () => {
  const app = new ESLint({ cwd: path.join(import.meta.dirname, '..') });

  it.each([
    ['src/features/projects/components/RiskRow.tsx', true],
    ['src/features/projects/schemas.ts', true],
    ['src/app/router/routes.tsx', true],
    // The one place that knows the format, and code that members never see
    ['src/lib/numbers/formatNumber.ts', false],
    ['src/features/projects/schemas.test.ts', false],
    ['src/features/projects/components/RiskRow.stories.tsx', false],
    ['src/test/testProject.ts', false],
  ])('look for plain numbers in %s: %s', async (file, isOn) => {
    // Rules come as [severity, …options], and 2 is an error
    const config: { rules?: Record<string, unknown[]> } = await app.calculateConfigForFile(file);
    expect(config.rules?.['app/no-plain-numbers']?.[0]).toBe(isOn ? 2 : undefined);
  }, 30_000);
});
