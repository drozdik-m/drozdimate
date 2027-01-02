import { moduleColors, type ModuleColor } from './moduleColors';

/** The color of a new module: the first one that the fewest modules have (FR-004). The rule of `VariantPlan` in the domain, for a row that is not stored yet */
export function nextColor(modules: readonly { color: ModuleColor }[]): ModuleColor {
  const counts = moduleColors.map(({ value }) => modules.filter(({ color }) => color === value).length);
  return moduleColors[counts.indexOf(Math.min(...counts))].value;
}
