import { fn } from 'storybook/test';
import { plainNumber } from '@/lib/numbers';
import { moduleColors } from '../variants/moduleColors';
import type { ModuleItem } from '../variants/moduleItem';
import type { VariantItem } from '../variants/variantItem';
import type { ModuleNumbers } from '../variants/variantNumbers';
import type { ModuleRowActions } from './ModuleRow';
import type { VariantCardActions } from './VariantCard';
import type { VariantChoices } from './VariantSwitch';

// Stories only: modules and variants of a project, their numbers, and actions

export const demoModule = (id: string, module: Partial<ModuleItem> = {}): ModuleItem => ({ id, text: id, description: '', color: 'violet', version: 'v1', ...module });

/** The modules of the seeded example, in short */
export const demoModuleItems: readonly ModuleItem[] = [
  demoModule('photos', { text: 'Meter photos', color: 'violet', description: 'Taking, uploading and storing a photo of the meter with each reading.' }),
  demoModule('payments', { text: 'Online payments', color: 'indigo', description: 'Paying an invoice by card or bank transfer in the portal.' }),
  demoModule('bank-identity', { text: 'Sign-in with bank identity', color: 'blue' }),
];

export const moduleNumbers = (numbers: Partial<ModuleNumbers> = {}): ModuleNumbers => ({
  effort: 87.3,
  notEstimatedCount: 0,
  workItemCount: 5,
  riskCount: 1,
  boundaryCount: 1,
  ...numbers,
});

/** As many as a project can have */
export const thirtyModuleItems: readonly ModuleItem[] = Array.from({ length: 30 }, (_, index) =>
  demoModule(`m${plainNumber(index)}`, { text: `Module ${plainNumber(index + 1)}`, color: moduleColors[index % moduleColors.length].value }),
);

export const demoVariant = (id: string, variant: Partial<VariantItem> = {}): VariantItem => ({ id, name: id, moduleIds: [], version: 'v1', ...variant });

export const demoVariants: readonly VariantItem[] = [
  demoVariant('basic', { name: 'Basic portal', moduleIds: ['photos'] }),
  demoVariant('standard', { name: 'Standard portal', moduleIds: ['photos', 'payments'] }),
  demoVariant('full', { name: 'Full portal', moduleIds: ['photos', 'payments', 'bank-identity'] }),
];

/** The choices of the switch: each variant with the colors of its modules */
export const choicesOf = (variants: readonly VariantItem[], modules: readonly ModuleItem[] = demoModuleItems): Pick<VariantChoices, 'variants' | 'allColors'> => ({
  variants: variants.map(({ id, name, moduleIds }) => ({ id, name, colors: modules.filter((module) => moduleIds.includes(module.id)).map(({ color }) => color) })),
  allColors: modules.map(({ color }) => color),
});

/** As many as a project can have */
export const tenVariants: readonly VariantItem[] = Array.from({ length: 10 }, (_, index) =>
  demoVariant(`v${plainNumber(index)}`, { name: `Variant ${plainNumber(index + 1)}`, moduleIds: demoModuleItems.slice(0, index % 4).map(({ id }) => id) }),
);

export const demoModuleActions: ModuleRowActions = {
  onChangeText: fn(),
  onTextEmpty: fn(),
  onTextDraft: fn(),
  onTextEditing: fn(),
  resumeText: () => undefined,
  onDetails: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
  onSaveAsNew: fn(),
};

export const demoVariantActions: VariantCardActions = {
  onRename: fn(),
  onNameDraft: fn(),
  onTick: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onSaveAsNew: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
};
