import { describe, expect, it } from 'vitest';
import { moduleColors } from './moduleColors';
import { nextColor } from './nextColor';

/** As many modules as given, each with the color it gets when it is added */
const modulesOf = (count: number) => Array.from({ length: count }, (_, index) => ({ color: moduleColors[index % moduleColors.length].value }));

// The cases of `AddModuleTests` in the domain
describe('nextColor', () => {
  it.each([
    [0, 'violet'],
    [1, 'indigo'],
    [9, 'gray'],
    [10, 'violet'],
    [11, 'indigo'],
  ])('after %i modules is the first one that the fewest have: %s', (count, expected) => {
    expect(nextColor(modulesOf(count))).toBe(expected);
  });

  it('uses a color again that became free', () => {
    expect(nextColor([{ color: 'violet' }, { color: 'blue' }])).toBe('indigo');
  });
});
