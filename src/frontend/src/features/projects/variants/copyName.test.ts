import { expect, it } from 'vitest';
import { copyName } from './copyName';

// `DuplicateVariantTests` of the server has the same cases
it.each<[name: string, others: string[], expected: string]>([
  ['Basic user', [], 'Basic user (2)'],
  ['Basic user (2)', [], 'Basic user (3)'],
  ['Basic user', ['Basic user (2)', 'Basic user (3)'], 'Basic user (4)'],
  ['Basic user', ['BASIC USER (2)'], 'Basic user (3)'],
  ['Basic user (9)', [], 'Basic user (10)'],
  // Only a number in brackets after a space counts
  ['Basic user(2)', [], 'Basic user(2) (2)'],
  ['Basic user (new)', [], 'Basic user (new) (2)'],
  ['(2)', [], '(2) (2)'],
  // At most 60 characters, and no half emoji or space before the number
  ['n'.repeat(60), [], `${'n'.repeat(56)} (2)`],
  [`${'n'.repeat(55)}🌱nnn`, [], `${'n'.repeat(55)} (2)`],
  [`${'n'.repeat(55)} nnnn`, [], `${'n'.repeat(55)} (2)`],
  [`${'n'.repeat(56)} (9)`, [], `${'n'.repeat(55)} (10)`],
])('names a copy of "%s" beside %j "%s"', (name, others, expected) => {
  expect(copyName(name, [name, ...others])).toBe(expected);
});
