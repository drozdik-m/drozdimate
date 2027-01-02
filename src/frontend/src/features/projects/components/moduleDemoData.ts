import type { ModuleOption } from './ModulePicker';
import type { RowModule } from './ModuleChip';
import { plainNumber } from '@/lib/numbers';
import { moduleColors } from '../variants/moduleColors';

// Stories only: modules, and what the rows show of them

export const demoModules = [
  { id: 'sign-in', name: 'Sign-in', color: 'violet' },
  { id: 'picture', name: 'Profile picture', color: 'indigo' },
  { id: 'payments', name: 'Online payments by card, bank transfer and wallet', color: 'teal' },
] as const satisfies readonly ModuleOption[];

/** As many as a project can have */
export const thirtyModules = Array.from({ length: 30 }, (_, index): ModuleOption => ({
  id: plainNumber(index),
  name: `Module ${plainNumber(index + 1)}`,
  color: moduleColors[index % moduleColors.length].value,
}));

/** What a row shows after its entry got a module */
export const rowModuleOf = (modules: readonly ModuleOption[], id: string | null): RowModule | null => {
  const module = modules.find((other) => other.id === id);
  return module ? { name: module.name, color: module.color } : null;
};
