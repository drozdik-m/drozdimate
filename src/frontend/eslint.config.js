import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import storybook from 'eslint-plugin-storybook';
import tseslint from 'typescript-eslint';
import noPlainNumbers from './eslint/noPlainNumbers.js';

export default defineConfig(
  // The fixtures break the rule on purpose. The test of the rule checks them
  globalIgnores(['dist', 'storybook-static', 'eslint/fixtures']),
  {
    extends: [js.configs.recommended, tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    extends: [jsxA11y.configs.recommended],
    files: ['**/*.tsx'],
    rules: {
      // A scrollable region must be focusable so keyboard users can scroll it (axe scrollable-region-focusable)
      'jsx-a11y-x/no-noninteractive-tabindex': [
        'error',
        { tags: [], roles: ['tabpanel', 'region'], allowExpressionValues: true },
      ],
    },
  },
  {
    // The drag library stays behind SortableList and SortableTree, so it can be replaced there
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/SortableList/**', 'src/components/ui/SortableTree/**', 'src/components/ui/sortable/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['@dnd-kit/*'], message: 'Use SortableList or SortableTree.' }] }],
    },
  },
  {
    // Numbers have one format for the whole app, defined in src/lib/numbers. The rule reads types, which makes linting slower
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx', 'src/test/**', 'src/storybook/**', 'src/lib/numbers/**'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { app: { rules: { 'no-plain-numbers': noPlainNumbers } } },
    rules: { 'app/no-plain-numbers': 'error' },
  },
  storybook.configs['flat/recommended'],
);
