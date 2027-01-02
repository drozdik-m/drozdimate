import { useMemo } from 'react';
import { presentRows } from '../changes/presentRows';
import type { ModuleItem } from './moduleItem';
import { useModulesView } from './useModulesView';
import type { VariantItem } from './variantItem';
import { useVariants } from './variantsContext';

/** The modules that the chosen variant does not contain, in their order. None for all work, and `undefined` while it is not known */
export function useLeftOutModules(projectId: string, variant: VariantItem | null | undefined): readonly ModuleItem[] | undefined {
  const { moduleQueue } = useVariants();
  const { view } = useModulesView(projectId);
  return useMemo(
    () => (variant === null ? [] : variant && view && presentRows(view).filter(({ id }) => !variant.moduleIds.includes(moduleQueue.idOf(id) ?? id))),
    [variant, view, moduleQueue],
  );
}
